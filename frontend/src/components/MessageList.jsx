import { Inbox, Search } from 'lucide-react'
import { formatDate } from '../api.js'
import { useT } from '../i18n.jsx'
import { RiskBadge, Skeleton, VERDICT } from './ui.jsx'

const TITLE_KEYS = { inbox: 'inbox', suspicious: 'suspicious', sent: 'sent', trash: 'trash' }

function initialsOf(name) {
  return (name || '?').replace(/[<>"]/g, '').split(/[\s@.]+/).filter(Boolean).map((w) => w[0]).join('').slice(0, 2).toUpperCase()
}

const AVATAR_COLORS = ['from-sky-500 to-indigo-500', 'from-emerald-500 to-teal-600', 'from-rose-500 to-pink-600',
  'from-amber-500 to-orange-600', 'from-violet-500 to-fuchsia-600', 'from-cyan-500 to-blue-600']
function avatarColor(text) {
  let h = 0
  for (const ch of text || '') h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return AVATAR_COLORS[h % AVATAR_COLORS.length]
}

export default function MessageList({ folder, messages, loading, selectedId, onSelect, query, onQuery, searchRef, fullWidth }) {
  const { t } = useT()
  return (
    <section className={`flex shrink-0 flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950 ${fullWidth ? 'w-full' : 'w-80 xl:w-96'}`}>
      <div className="space-y-2 border-b border-slate-200 p-3 dark:border-slate-800">
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg font-semibold">{t(TITLE_KEYS[folder])}</h2>
          <span className="text-xs text-slate-400">{loading ? '' : messages.length}</span>
        </div>
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
          <input ref={searchRef} value={query} onChange={(e) => onQuery(e.target.value)} placeholder={`${t('searchMail')}  (/)`}
            className="w-full rounded-lg bg-slate-100 py-2 pl-8 pr-3 text-sm outline-none transition focus:bg-white focus:ring-2 focus:ring-indigo-100 dark:bg-slate-900 dark:focus:bg-slate-900 dark:focus:ring-indigo-500/30" />
        </div>
        {folder === 'suspicious' && (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">{t('suspiciousNotice')}</p>
        )}
      </div>

      <ul className="flex-1 overflow-y-auto" aria-label={t(TITLE_KEYS[folder])}>
        {loading && Array.from({ length: 6 }).map((_, i) => (
          <li key={i} className="flex gap-3 border-b border-slate-100 px-4 py-3 dark:border-slate-900">
            <Skeleton className="h-9 w-9 rounded-full" />
            <div className="flex-1 space-y-2"><Skeleton className="h-3 w-1/2" /><Skeleton className="h-3 w-4/5" /><Skeleton className="h-2.5 w-3/5" /></div>
          </li>
        ))}
        {!loading && messages.length === 0 && (
          <li className="flex flex-col items-center gap-2 p-10 text-center text-sm text-slate-400">
            <Inbox className="h-10 w-10 opacity-50" /> {t('noMessages')}
          </li>
        )}
        {!loading && messages.map((m) => {
          const who = folder === 'sent' ? `${t('to')}: ${m.to_address}` : (m.from_name || m.from_address)
          const isSel = selectedId === m.id
          const stripe = folder !== 'sent' && m.verdict !== 'safe' ? VERDICT[m.verdict].bar : 'bg-transparent'
          return (
            <li key={m.id} className="pg-fade-up">
              <button onClick={() => onSelect(m.id)} aria-current={isSel}
                className={`relative flex w-full gap-3 border-b border-slate-100 px-4 py-3 text-left transition dark:border-slate-900
                  ${isSel ? 'bg-indigo-50 dark:bg-indigo-500/10' : 'hover:bg-slate-50 dark:hover:bg-slate-900'}`}>
                <span className={`absolute inset-y-0 left-0 w-1 ${stripe}`} />
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-xs font-semibold text-white ${avatarColor(m.from_address)}`}>
                  {initialsOf(folder === 'sent' ? m.to_address : (m.from_name || m.from_address))}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    {!m.is_read && <span className="h-2 w-2 shrink-0 rounded-full bg-indigo-600 dark:bg-indigo-400" />}
                    <span className={`flex-1 truncate text-sm ${m.is_read ? 'text-slate-600 dark:text-slate-400' : 'font-semibold'}`}>{who}</span>
                    <span className="shrink-0 text-xs text-slate-400">{formatDate(m.created_at)}</span>
                  </span>
                  <span className="mt-0.5 flex items-center gap-2">
                    <span className={`flex-1 truncate text-sm ${m.is_read ? 'text-slate-600 dark:text-slate-400' : 'font-medium'}`}>{m.subject || t('noSubject')}</span>
                    {folder !== 'sent' && m.verdict !== 'safe' && <RiskBadge verdict={m.verdict} score={m.risk_score} small />}
                  </span>
                  <span className="mt-0.5 block truncate text-xs text-slate-400 dark:text-slate-500">{m.preview}</span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
