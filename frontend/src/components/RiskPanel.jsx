import { useState } from 'react'
import { ChevronDown, ChevronUp, ImageOff, ShieldAlert, ShieldCheck, ShieldX } from 'lucide-react'
import { CATEGORY_LABELS, RiskBadge } from './ui.jsx'

const SEVERITY_DOT = { high: 'bg-red-500', medium: 'bg-amber-500', low: 'bg-slate-400' }
const BAR = { safe: 'bg-emerald-500', suspicious: 'bg-amber-500', dangerous: 'bg-red-500' }
const BOX = {
  safe: 'border-emerald-200 bg-emerald-50/50',
  suspicious: 'border-amber-200 bg-amber-50/60',
  dangerous: 'border-red-200 bg-red-50/60',
}
const HEADLINE = {
  safe: 'No threat detected',
  suspicious: 'Be careful with this email',
  dangerous: 'This email is probably an attack',
}

export default function RiskPanel({ message }) {
  const a = message.analysis || {}
  const findings = a.findings || []
  const [open, setOpen] = useState(message.verdict !== 'safe')
  const Icon = message.verdict === 'dangerous' ? ShieldX : message.verdict === 'suspicious' ? ShieldAlert : ShieldCheck
  const blocked = a.tracking?.remote_images || 0

  return (
    <section className={`mt-4 rounded-xl border p-4 ${BOX[message.verdict] || BOX.safe}`}>
      <button className="flex w-full items-center gap-3 text-left" onClick={() => setOpen((o) => !o)}>
        <Icon className="h-6 w-6 shrink-0" />
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <span className="font-medium">{HEADLINE[message.verdict]}</span>
            <RiskBadge verdict={message.verdict} score={message.risk_score} />
          </div>
          <div className="mt-2 h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-slate-200">
            <div className={`h-full ${BAR[message.verdict]}`} style={{ width: `${Math.max(message.risk_score, 3)}%` }} />
          </div>
        </div>
        {findings.length > 0 && (open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />)}
      </button>

      {(a.categories?.length > 0 || blocked > 0) && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {a.categories?.map((c) => (
            <span key={c} className="rounded-full bg-white px-2 py-0.5 text-xs ring-1 ring-slate-200">{CATEGORY_LABELS[c] || c}</span>
          ))}
          {blocked > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-xs text-slate-600 ring-1 ring-slate-200">
              <ImageOff className="h-3 w-3" /> {blocked} remote image(s) blocked
            </span>
          )}
        </div>
      )}

      {open && findings.length > 0 && (
        <ul className="mt-3 space-y-2">
          {findings.map((f, i) => (
            <li key={i} className="flex gap-2 rounded-lg bg-white/80 p-2.5 text-sm ring-1 ring-slate-200">
              <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${SEVERITY_DOT[f.severity]}`} />
              <div>
                <p className="font-medium">{f.title} <span className="font-normal text-slate-400">+{f.points}</span></p>
                <p className="text-slate-600">{f.detail}</p>
              </div>
            </li>
          ))}
        </ul>
      )}

      {open && (a.ml || a.auto_reply) && (
        <div className="mt-3 space-y-0.5 text-xs text-slate-500">
          {a.ml && (a.ml.reason
            ? <p>AI model not applied: {a.ml.reason} (rule-based checks still apply)</p>
            : <p>AI model (TF-IDF + logistic regression): {a.ml.label}, {Math.round(a.ml.confidence * 100)}% confidence</p>)}
          {a.auto_reply && <p>Auto-reply: {a.auto_reply}</p>}
        </div>
      )}
    </section>
  )
}
