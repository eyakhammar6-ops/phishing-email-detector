import { useEffect, useState } from 'react'
import { ImageOff, Mail, ShieldAlert, ShieldCheck, ShieldX } from 'lucide-react'
import { api } from '../api.js'
import { useT } from '../i18n.jsx'
import { RiskBadge, ScoreGauge, Skeleton, VERDICT } from './ui.jsx'

const CATEGORY_COLORS = {
  phishing: 'bg-red-500', bec: 'bg-rose-400', spam: 'bg-amber-500', lookalike: 'bg-violet-500',
  prompt_injection: 'bg-fuchsia-500', tracking: 'bg-sky-500', malware: 'bg-orange-600',
}

function Card({ children, className = '' }) {
  return <div className={`rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800 ${className}`}>{children}</div>
}

function Stat({ icon: Icon, label, value, tone }) {
  return (
    <Card className="pg-fade-up flex items-center gap-4">
      <span className={`flex h-11 w-11 items-center justify-center rounded-xl ${tone}`}><Icon className="h-5 w-5" /></span>
      <div>
        <p className="text-2xl font-bold leading-tight">{value}</p>
        <p className="text-xs text-slate-500 dark:text-slate-400">{label}</p>
      </div>
    </Card>
  )
}

export default function Dashboard({ onOpenThreat }) {
  const { t, lang } = useT()
  const [s, setS] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => { api('/messages/stats').then(setS).catch((e) => setError(e.message)) }, [])

  if (error) return <p className="p-6 text-sm text-red-600">{error}</p>
  if (!s) {
    return (
      <div className="mx-auto max-w-6xl space-y-4 p-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-24" />)}</div>
        <Skeleton className="h-64" />
      </div>
    )
  }

  const threats = s.verdicts.suspicious + s.verdicts.dangerous
  const protection = s.total ? Math.round((threats / s.total) * 100) : 0
  const catEntries = Object.entries(s.categories)
  const catMax = Math.max(1, ...catEntries.map(([, n]) => n))
  const dayMax = Math.max(1, ...s.timeline.map((d) => d.safe + d.suspicious + d.dangerous))
  const dayLabel = (iso) => new Date(iso + 'T12:00:00').toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-GB', { day: '2-digit', month: 'short' })

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 pb-24 sm:p-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t('dashboard')}</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">{t('dashSub')}</p>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <Stat icon={Mail} label={t('statTotal')} value={s.total} tone="bg-indigo-100 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300" />
        <Stat icon={ShieldX} label={t('statDangerous')} value={s.verdicts.dangerous} tone="bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300" />
        <Stat icon={ShieldAlert} label={t('statSuspicious')} value={s.verdicts.suspicious} tone="bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300" />
        <Stat icon={ShieldCheck} label={t('statSafe')} value={s.verdicts.safe} tone="bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300" />
        <Stat icon={ImageOff} label={t('statTrackers')} value={s.remote_images_blocked} tone="bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300" />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Share of threats + average score */}
        <Card className="flex flex-col items-center justify-center gap-3 text-center">
          <p className="text-sm font-semibold">{t('protection')}</p>
          <ScoreGauge score={protection} verdict={protection >= 50 ? 'dangerous' : protection >= 20 ? 'suspicious' : 'safe'} size={130} />
          <p className="text-xs text-slate-500 dark:text-slate-400">{threats} / {s.total} · {t('statDangerous')} + {t('statSuspicious')}</p>
          <div className="mt-2 grid w-full grid-cols-2 gap-2 text-sm">
            <div className="rounded-xl bg-slate-50 p-2 dark:bg-slate-800/60"><p className="font-bold">{s.average_score}</p><p className="text-xs text-slate-500">{t('avgScore')}</p></div>
            <div className="rounded-xl bg-slate-50 p-2 dark:bg-slate-800/60"><p className="font-bold">{s.external}</p><p className="text-xs text-slate-500">{t('externalMail')}</p></div>
          </div>
        </Card>

        {/* Threats by category */}
        <Card className="lg:col-span-2">
          <p className="mb-4 text-sm font-semibold">{t('byCategory')}</p>
          {catEntries.length === 0 ? <p className="text-sm text-slate-400">{t('noThreats')}</p> : (
            <ul className="space-y-3">
              {catEntries.map(([cat, n]) => (
                <li key={cat} className="grid grid-cols-[minmax(110px,170px)_1fr_auto] items-center gap-3 text-sm">
                  <span className="truncate text-slate-600 dark:text-slate-300">{t(`c_${cat}`)}</span>
                  <span className="h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <span className={`block h-full rounded-full ${CATEGORY_COLORS[cat] || 'bg-slate-400'}`}
                      style={{ width: `${(n / catMax) * 100}%`, transition: 'width .6s ease' }} />
                  </span>
                  <span className="w-6 text-right font-semibold">{n}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* 14-day timeline (stacked bars) */}
      <Card>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold">{t('last14')}</p>
          <div className="flex gap-3 text-xs text-slate-500 dark:text-slate-400">
            {['safe', 'suspicious', 'dangerous'].map((v) => (
              <span key={v} className="flex items-center gap-1"><span className={`h-2.5 w-2.5 rounded-sm ${VERDICT[v].bar}`} />{t(`v_${v}`)}</span>
            ))}
          </div>
        </div>
        <div className="flex h-44 items-end gap-1.5">
          {s.timeline.map((d) => {
            const total = d.safe + d.suspicious + d.dangerous
            return (
              <div key={d.day} className="group flex h-full flex-1 flex-col items-center justify-end gap-1" title={`${dayLabel(d.day)}: ${total}`}>
                <span className="text-[10px] text-slate-400 opacity-0 transition group-hover:opacity-100">{total}</span>
                <div className="flex w-full max-w-8 flex-col-reverse overflow-hidden rounded-md" style={{ height: `${(total / dayMax) * 100}%`, minHeight: total ? 4 : 0 }}>
                  {['safe', 'suspicious', 'dangerous'].map((v) => d[v] > 0 && (
                    <div key={v} className={VERDICT[v].bar} style={{ height: `${(d[v] / total) * 100}%` }} />
                  ))}
                </div>
                <span className="hidden text-[10px] text-slate-400 sm:block">{dayLabel(d.day).split(' ')[0]}</span>
              </div>
            )
          })}
        </div>
      </Card>

      {/* Most dangerous emails */}
      <Card>
        <p className="mb-3 text-sm font-semibold">{t('topThreats')}</p>
        {s.top_threats.length === 0 ? <p className="text-sm text-slate-400">{t('noThreats')}</p> : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {s.top_threats.map((m) => (
              <li key={m.id}>
                <button onClick={() => onOpenThreat(m)} className="flex w-full items-center gap-3 rounded-lg px-2 py-2.5 text-left transition hover:bg-slate-50 dark:hover:bg-slate-800/60">
                  <RiskBadge verdict={m.verdict} score={m.risk_score} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{m.subject || t('noSubject')}</span>
                    <span className="block truncate text-xs text-slate-500 dark:text-slate-400">{m.from_name || m.from_address} · {m.categories.map((c) => t(`c_${c}`)).join(', ')}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
