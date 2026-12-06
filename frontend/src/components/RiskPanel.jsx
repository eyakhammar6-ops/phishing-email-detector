import { useState } from 'react'
import { ChevronDown, ChevronUp, ImageOff } from 'lucide-react'
import { useT } from '../i18n.jsx'
import { RiskBadge, ScoreGauge, VERDICT } from './ui.jsx'

const SEVERITY_DOT = { high: 'bg-red-500', medium: 'bg-amber-500', low: 'bg-slate-400' }
const HEADLINE = { safe: 'bannerSafe', suspicious: 'bannerSuspicious', dangerous: 'bannerDangerous' }

export default function RiskPanel({ message }) {
  const { t, findingTitle } = useT()
  const a = message.analysis || {}
  const findings = a.findings || []
  const [open, setOpen] = useState(message.verdict !== 'safe')
  const v = VERDICT[message.verdict] || VERDICT.safe
  const blocked = a.tracking?.remote_images || 0

  return (
    <section className={`mt-3 rounded-2xl p-4 ring-1 ${v.bg} ${v.ring}`}>
      <button className="flex w-full items-center gap-4 text-left" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <ScoreGauge score={message.risk_score} verdict={message.verdict} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold">{t(HEADLINE[message.verdict])}</span>
            <RiskBadge verdict={message.verdict} score={message.risk_score} />
          </div>
          {(a.categories?.length > 0 || blocked > 0) && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {a.categories?.map((c) => (
                <span key={c} className="rounded-full bg-white px-2 py-0.5 text-xs ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-700">{t(`c_${c}`)}</span>
              ))}
              {blocked > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-xs text-slate-600 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700">
                  <ImageOff className="h-3 w-3" /> {t('remoteBlocked', { n: blocked })}
                </span>
              )}
            </div>
          )}
        </div>
        {findings.length > 0 && (open ? <ChevronUp className="h-4 w-4 shrink-0" /> : <ChevronDown className="h-4 w-4 shrink-0" />)}
      </button>

      {open && findings.length > 0 && (
        <ul className="mt-4 space-y-2">
          {findings.map((f, i) => (
            <li key={i} className="pg-fade-up flex gap-3 rounded-xl bg-white/90 p-3 text-sm ring-1 ring-slate-200 dark:bg-slate-900/80 dark:ring-slate-700"
              style={{ animationDelay: `${i * 30}ms` }}>
              <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${SEVERITY_DOT[f.severity]}`} />
              <div className="min-w-0 flex-1">
                <p className="flex items-baseline justify-between gap-2 font-medium">
                  <span>{findingTitle(f.title)}</span>
                  <span className="shrink-0 rounded bg-slate-100 px-1.5 text-xs font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-400">+{f.points}</span>
                </p>
                <p className="mt-0.5 text-slate-600 dark:text-slate-400">{f.detail}</p>
              </div>
            </li>
          ))}
        </ul>
      )}

      {open && (a.ml || a.auto_reply) && (
        <div className="mt-3 space-y-0.5 text-xs text-slate-500 dark:text-slate-400">
          {a.ml && (a.ml.reason
            ? <p>{t('mlNotApplied')}</p>
            : <p>{t('mlApplied', { label: a.ml.label, conf: Math.round(a.ml.confidence * 100) })}</p>)}
          {a.auto_reply && <p>{t('autoReplyNote', { text: a.auto_reply })}</p>}
        </div>
      )}
    </section>
  )
}
