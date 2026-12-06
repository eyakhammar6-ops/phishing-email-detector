import { X } from 'lucide-react'

export const inputClass =
  'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100'

export function Modal({ title, onClose, children, wide = false }) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/40 p-4" onMouseDown={onClose}>
      <div
        className={`max-h-[90vh] w-full overflow-y-auto rounded-2xl bg-white shadow-xl ${wide ? 'max-w-3xl' : 'max-w-lg'}`}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 flex items-center justify-between border-b border-slate-200 bg-white px-5 py-3">
          <h2 className="font-semibold">{title}</h2>
          <button onClick={onClose} className="rounded p-1 text-slate-500 hover:bg-slate-100" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  )
}

const VERDICT_STYLES = {
  safe: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  suspicious: 'bg-amber-50 text-amber-700 ring-amber-200',
  dangerous: 'bg-red-50 text-red-700 ring-red-200',
}

export function RiskBadge({ verdict, score, small = false }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full font-medium ring-1 ${VERDICT_STYLES[verdict] || VERDICT_STYLES.safe} ${small ? 'px-1.5 py-0 text-[10px]' : 'px-2 py-0.5 text-xs'}`}>
      {verdict}{score !== undefined && ` · ${score}`}
    </span>
  )
}

export const CATEGORY_LABELS = {
  phishing: 'Phishing',
  bec: 'BEC / CEO fraud',
  spam: 'Spam',
  lookalike: 'Look-alike domain',
  prompt_injection: 'Prompt injection',
  tracking: 'Tracking pixel',
  malware: 'Dangerous attachment',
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
