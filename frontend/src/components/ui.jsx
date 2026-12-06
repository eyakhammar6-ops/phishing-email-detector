import { useEffect } from 'react'
import { Languages, Monitor, Moon, Sun, X } from 'lucide-react'
import { useT } from '../i18n.jsx'
import { useTheme } from '../theme.jsx'

export const inputClass =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none placeholder:text-slate-400 ' +
  'focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 ' +
  'dark:focus:ring-indigo-500/20'

export const buttonClass =
  'inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 ' +
  'transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'

export const primaryButtonClass =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white ' +
  'shadow-sm transition hover:bg-indigo-700 disabled:opacity-60'

export function Modal({ title, onClose, children, wide = false }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 backdrop-blur-sm sm:items-center sm:p-4"
      onMouseDown={onClose}>
      <div
        role="dialog" aria-modal="true" aria-label={title}
        className={`pg-fade-up max-h-[92vh] w-full overflow-y-auto rounded-t-2xl bg-white shadow-2xl ring-1 ring-slate-200 sm:rounded-2xl
          dark:bg-slate-900 dark:ring-slate-800 ${wide ? 'sm:max-w-3xl' : 'sm:max-w-lg'}`}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white/90 px-5 py-3 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
          <h2 className="font-semibold">{title}</h2>
          <button onClick={onClose} className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  )
}

export const VERDICT = {
  safe: { text: 'text-emerald-700 dark:text-emerald-300', bg: 'bg-emerald-50 dark:bg-emerald-500/10', ring: 'ring-emerald-200 dark:ring-emerald-500/30', bar: 'bg-emerald-500', stroke: '#10b981' },
  suspicious: { text: 'text-amber-700 dark:text-amber-300', bg: 'bg-amber-50 dark:bg-amber-500/10', ring: 'ring-amber-200 dark:ring-amber-500/30', bar: 'bg-amber-500', stroke: '#f59e0b' },
  dangerous: { text: 'text-red-700 dark:text-red-300', bg: 'bg-red-50 dark:bg-red-500/10', ring: 'ring-red-200 dark:ring-red-500/30', bar: 'bg-red-500', stroke: '#ef4444' },
}

export function RiskBadge({ verdict, score, small = false }) {
  const { t } = useT()
  const v = VERDICT[verdict] || VERDICT.safe
  return (
    <span className={`inline-flex items-center gap-1 rounded-full font-medium ring-1 ${v.bg} ${v.text} ${v.ring} ${small ? 'px-1.5 py-0 text-[10px]' : 'px-2 py-0.5 text-xs'}`}>
      {t(`v_${verdict}`)}{score !== undefined && ` · ${score}`}
    </span>
  )
}

/** Circular risk gauge (0-100). */
export function ScoreGauge({ score, verdict, size = 88 }) {
  const { t } = useT()
  const r = 38
  const c = 2 * Math.PI * r
  const v = VERDICT[verdict] || VERDICT.safe
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} title={`${t('riskScore')}: ${score}/100`}>
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
        <circle cx="50" cy="50" r={r} fill="none" strokeWidth="10" className="stroke-slate-200 dark:stroke-slate-700" />
        <circle cx="50" cy="50" r={r} fill="none" strokeWidth="10" stroke={v.stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - Math.max(score, 2) / 100)} style={{ transition: 'stroke-dashoffset .6s ease' }} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={`text-xl font-bold leading-none ${v.text}`}>{score}</span>
        <span className="text-[10px] text-slate-400">/100</span>
      </div>
    </div>
  )
}

export function Skeleton({ className = '' }) {
  return <div className={`animate-pulse rounded bg-slate-200 dark:bg-slate-800 ${className}`} />
}

/** Stack of toasts at the bottom of the screen. toast: {id, text, kind, action?: {label, onClick}} */
export function Toasts({ items, onDismiss }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex flex-col items-center gap-2 px-4">
      {items.map((toast) => (
        <div key={toast.id}
          className={`pg-fade-up pointer-events-auto flex max-w-md items-center gap-3 rounded-xl px-4 py-2.5 text-sm text-white shadow-lg
            ${toast.kind === 'error' ? 'bg-red-600' : toast.kind === 'mail' ? 'bg-indigo-600' : 'bg-slate-800 dark:bg-slate-700'}`}>
          <span className="flex-1">{toast.text}</span>
          {toast.action && (
            <button className="rounded-md bg-white/20 px-2 py-0.5 text-xs font-medium hover:bg-white/30"
              onClick={() => { toast.action.onClick(); onDismiss(toast.id) }}>{toast.action.label}</button>
          )}
          <button onClick={() => onDismiss(toast.id)} className="opacity-70 hover:opacity-100" aria-label="Dismiss"><X className="h-4 w-4" /></button>
        </div>
      ))}
    </div>
  )
}

/** Light / dark / auto + FR / EN switches. */
export function Preferences({ compact = false }) {
  const { theme, setTheme } = useTheme()
  const { lang, setLang, t } = useT()
  const options = [['light', Sun], ['dark', Moon], ['system', Monitor]]
  return (
    <div className={`flex items-center gap-2 ${compact ? 'justify-between' : ''}`}>
      <div className="flex rounded-lg bg-slate-200/70 p-0.5 dark:bg-slate-800" role="group" aria-label={t('theme')}>
        {options.map(([value, Icon]) => (
          <button key={value} onClick={() => setTheme(value)} title={t(value)} aria-label={t(value)} aria-pressed={theme === value}
            className={`rounded-md p-1.5 transition ${theme === value ? 'bg-white text-indigo-600 shadow-sm dark:bg-slate-700 dark:text-indigo-300' : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'}`}>
            <Icon className="h-3.5 w-3.5" />
          </button>
        ))}
      </div>
      <button onClick={() => setLang(lang === 'fr' ? 'en' : 'fr')} title={t('language')}
        className="flex items-center gap-1 rounded-lg bg-slate-200/70 px-2 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 dark:bg-slate-800 dark:text-slate-300 dark:hover:text-white">
        <Languages className="h-3.5 w-3.5" /> {lang === 'fr' ? 'FR' : 'EN'}
      </button>
    </div>
  )
}

/** Tiny, safe markdown renderer for chatbot answers (bold, italics, `code`, bullet lists). */
export function Markdown({ text }) {
  const renderInline = (line, key) => {
    const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`|_[^_]+_)/g)
    return (
      <span key={key}>
        {parts.map((p, i) => {
          if (p.startsWith('**') && p.endsWith('**') && p.length > 4) return <strong key={i}>{p.slice(2, -2)}</strong>
          if (p.startsWith('`') && p.endsWith('`') && p.length > 2) return <code key={i}>{p.slice(1, -1)}</code>
          if (p.startsWith('_') && p.endsWith('_') && p.length > 2) return <em key={i}>{p.slice(1, -1)}</em>
          return p
        })}
      </span>
    )
  }
  const blocks = []
  let list = []
  const flush = () => {
    if (list.length) blocks.push(<ul key={`ul${blocks.length}`}>{list}</ul>)
    list = []
  }
  ;(text || '').split('\n').forEach((raw, i) => {
    const line = raw.trimEnd()
    const bullet = line.match(/^\s*(?:[-*•]|\d+\.)\s+(.*)$/)
    if (bullet) list.push(<li key={i}>{renderInline(bullet[1], i)}</li>)
    else {
      flush()
      if (line.trim()) blocks.push(<p key={i}>{renderInline(line, i)}</p>)
    }
  })
  flush()
  return <div className="md">{blocks}</div>
}
