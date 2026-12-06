import { useState } from 'react'
import {
  AlertTriangle, Bot, Eye, EyeOff, Flag, Inbox, Link2, Paperclip, Reply, ShieldCheck, Trash2,
} from 'lucide-react'
import { api } from '../api.js'
import SafeHtml from './SafeHtml.jsx'
import RiskPanel from './RiskPanel.jsx'

export default function MessageView({ message, onAction, onAskAi, onReply, notify }) {
  const [clickedLink, setClickedLink] = useState(null)
  const [revealHidden, setRevealHidden] = useState(false)
  const [drafting, setDrafting] = useState(false)

  if (!message) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 text-slate-400">
        <ShieldCheck className="h-12 w-12" />
        <p className="text-sm">Select a message to read it and see its security scan.</p>
      </div>
    )
  }

  const m = message
  const isSent = m.folder === 'sent'

  async function run(path, options, successText) {
    try {
      const res = await api(path, options)
      if (successText) notify(successText)
      return res
    } catch (err) {
      notify(err.message, 'error')
      return undefined
    }
  }

  async function report(label) {
    const updated = await run(`/messages/${m.id}/report`, { method: 'POST', body: { label } },
      label === 'safe' ? 'Marked as safe, moved to Inbox' : `Reported as ${label}`)
    if (updated) onAction(updated)
  }

  async function remove() {
    const res = await run(`/messages/${m.id}`, { method: 'DELETE' }, m.folder === 'trash' ? 'Deleted forever' : 'Moved to Trash')
    if (res) onAction(null)
  }

  async function restore() {
    const updated = await run(`/messages/${m.id}/move`, { method: 'POST', body: { folder: 'inbox' } }, 'Moved to Inbox')
    if (updated) onAction(updated)
  }

  async function draftReply() {
    setDrafting(true)
    const res = await run(`/chat/draft-reply/${m.id}`, { method: 'POST', body: { instructions: '' } })
    setDrafting(false)
    if (!res) return
    if (res.refused) { notify(res.reply, 'error'); return }
    onReply({ to: res.to, subject: res.subject, body: res.body, warning: res.warning })
  }

  const btn = 'inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50'

  return (
    <article className="mx-auto max-w-4xl p-6">
      <div className="flex flex-wrap gap-2">
        {!isSent && (
          <>
            <button className={`${btn} border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100`} onClick={() => onAskAi('explain', m)}>
              <Bot className="h-4 w-4" /> Explain with AI
            </button>
            <button className={btn} onClick={draftReply} disabled={drafting}>
              <Reply className="h-4 w-4" /> {drafting ? 'Drafting…' : 'Reply with AI draft'}
            </button>
            {m.folder !== 'suspicious' && (
              <button className={btn} onClick={() => report('phishing')}><Flag className="h-4 w-4 text-red-600" /> Report phishing</button>
            )}
            {m.folder !== 'inbox' && m.folder !== 'trash' && (
              <button className={btn} onClick={() => report('safe')}><ShieldCheck className="h-4 w-4 text-emerald-600" /> Not dangerous</button>
            )}
          </>
        )}
        {m.folder === 'trash' && <button className={btn} onClick={restore}><Inbox className="h-4 w-4" /> Restore</button>}
        <button className={btn} onClick={remove}><Trash2 className="h-4 w-4" /> {m.folder === 'trash' ? 'Delete forever' : 'Delete'}</button>
      </div>

      <h1 className="mt-5 text-xl font-semibold">{m.subject || '(no subject)'}</h1>
      <div className="mt-2 text-sm">
        <p>
          <span className="font-medium">{m.from_name || m.from_address}</span>{' '}
          <span className="text-slate-500">&lt;{m.from_address}&gt;</span>
          {m.is_external && (
            <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-600" title="Sent from outside your organization">
              External
            </span>
          )}
        </p>
        <p className="text-slate-500">To: {m.to_address} · {new Date(m.created_at).toLocaleString()}</p>
        {m.reply_to && m.reply_to !== m.from_address && (
          <p className="mt-1 inline-flex items-center gap-1 text-amber-700">
            <AlertTriangle className="h-3.5 w-3.5" /> Replies go to: {m.reply_to}
          </p>
        )}
      </div>

      {!isSent && <VerdictBanner message={m} />}

      {m.attachments?.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {m.attachments.map((a) => (
            <span key={a} className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-xs">
              <Paperclip className="h-3.5 w-3.5" /> {a}
            </span>
          ))}
        </div>
      )}

      {clickedLink && (
        <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm">
          <p className="flex items-center gap-1.5 font-medium text-amber-800"><Link2 className="h-4 w-4" /> Link not opened</p>
          <p className="mt-1 text-amber-900">Shown text: <span className="font-mono">{clickedLink.text || '(none)'}</span></p>
          <p className="break-all text-amber-900">Real destination: <span className="font-mono">{clickedLink.href}</span></p>
          <button className="mt-1 text-xs text-amber-700 underline" onClick={() => setClickedLink(null)}>Dismiss</button>
        </div>
      )}

      {m.analysis?.has_hidden_text && (
        <button onClick={() => setRevealHidden((v) => !v)} className="mt-4 inline-flex items-center gap-1.5 text-xs text-red-700 hover:underline">
          {revealHidden ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
          {revealHidden ? 'Hide the hidden text again' : 'This email hides text from you. Reveal it'}
        </button>
      )}

      <div className="mt-4 rounded-xl border border-slate-200 p-4">
        {m.body_html ? (
          <SafeHtml html={m.body_html} revealHidden={revealHidden} onLinkClick={(href, text) => setClickedLink({ href, text })} />
        ) : (
          <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed">{m.body_text}</pre>
        )}
      </div>

      {!isSent && (
        <div id="security-analysis" className="mt-6 scroll-mt-4">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Security analysis</h2>
          <RiskPanel message={m} />
        </div>
      )}
    </article>
  )
}

const BANNER = {
  safe: { cls: 'border-emerald-200 bg-emerald-50 text-emerald-800', icon: ShieldCheck, text: 'No threat detected' },
  suspicious: { cls: 'border-amber-200 bg-amber-50 text-amber-800', icon: AlertTriangle, text: 'Be careful with this email' },
  dangerous: { cls: 'border-red-200 bg-red-50 text-red-800', icon: AlertTriangle, text: 'This email is probably an attack: don’t click its links' },
}

/** One-line warning above the email; the full analysis is below it. */
function VerdictBanner({ message }) {
  const b = BANNER[message.verdict] || BANNER.safe
  const Icon = b.icon
  const count = message.analysis?.findings?.length || 0
  return (
    <div className={`mt-4 flex items-center gap-2 rounded-lg border px-3 py-2 text-sm ${b.cls}`}>
      <Icon className="h-4 w-4 shrink-0" />
      <span className="flex-1 font-medium">{b.text} <span className="font-normal opacity-75">({message.risk_score}/100)</span></span>
      {count > 0 && (
        <button
          className="shrink-0 text-xs underline"
          onClick={() => document.getElementById('security-analysis')?.scrollIntoView({ behavior: 'smooth' })}
        >
          See why ({count})
        </button>
      )}
    </div>
  )
}
