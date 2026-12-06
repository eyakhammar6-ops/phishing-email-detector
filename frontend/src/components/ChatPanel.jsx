import { useEffect, useRef, useState } from 'react'
import { Bot, Send, X } from 'lucide-react'
import { api } from '../api.js'
import { Markdown } from './ui.jsx'

const QUICK = [
  'Is this email safe?',
  'How do I recognize CEO fraud (BEC)?',
  'What is a tracking pixel?',
  'Remind me to check my emails tomorrow',
]

export default function ChatPanel({ selected, request, onClose, onReminderCreated }) {
  const [turns, setTurns] = useState([
    { role: 'assistant', content: "Hi! I'm your PhishGuard assistant. Ask me about an email, security advice, or say \"remind me to…\"." },
  ])
  const [input, setInput] = useState('')
  const [useContext, setUseContext] = useState(true)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState(null)
  const endRef = useRef(null)
  const handled = useRef(null)

  useEffect(() => { api('/chat/status').then(setStatus).catch(() => setStatus({ online: false })) }, [])
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [turns, busy])

  // "Explain with AI" button in the message view
  useEffect(() => {
    if (!request || handled.current === request.nonce) return
    handled.current = request.nonce
    if (request.type === 'explain') {
      ask(`Explain this email: "${request.subject || '(no subject)'}"`, () =>
        api(`/chat/explain/${request.messageId}`, { method: 'POST' }))
    }
  }, [request]) // eslint-disable-line react-hooks/exhaustive-deps

  async function ask(shownText, call) {
    setTurns((t) => [...t, { role: 'user', content: shownText }])
    setBusy(true)
    try {
      const res = await call()
      setTurns((t) => [...t, { role: 'assistant', content: res.reply, source: res.source }])
      if (res.reminder_created) onReminderCreated?.()
    } catch (err) {
      setTurns((t) => [...t, { role: 'assistant', content: `Error: ${err.message}`, source: 'error' }])
    } finally {
      setBusy(false)
    }
  }

  function send(text) {
    const message = text.trim()
    if (!message || busy) return
    setInput('')
    const history = turns.slice(1).filter((t) => t.source !== 'error').map(({ role, content }) => ({ role, content }))
    ask(message, () => api('/chat', {
      method: 'POST',
      body: { message, message_id: useContext && selected && selected.folder !== 'sent' ? selected.id : null, history: history.slice(-10) },
    }))
  }

  return (
    <aside className="flex w-96 shrink-0 flex-col border-l border-slate-200 bg-slate-50">
      <div className="flex items-center gap-2 border-b border-slate-200 bg-white px-4 py-3">
        <Bot className="h-5 w-5 text-indigo-600" />
        <div className="flex-1">
          <p className="text-sm font-semibold">PhishGuard AI</p>
          <p className="text-[11px] text-slate-500">
            {status === null ? 'Checking model…'
              : status.online && status.model_installed ? `Local model: ${status.model}`
              : status.online ? `Ollama running, but model ${status.model} is not installed`
              : 'AI model offline: rule-based answers'}
          </p>
        </div>
        <button onClick={onClose} className="rounded p-1 text-slate-500 hover:bg-slate-100" aria-label="Close assistant">
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {turns.map((t, i) => (
          <div key={i} className={`flex ${t.role === 'user' ? 'justify-end' : ''}`}>
            <div className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${t.role === 'user' ? 'bg-indigo-600 text-white' : 'bg-white ring-1 ring-slate-200'}`}>
              {t.role === 'assistant' ? <Markdown text={t.content} /> : t.content}
            </div>
          </div>
        ))}
        {busy && <div className="w-16 rounded-2xl bg-white px-3 py-2 text-sm text-slate-400 ring-1 ring-slate-200">…</div>}
        <div ref={endRef} />
      </div>

      <div className="border-t border-slate-200 bg-white p-3">
        <div className="mb-2 flex flex-wrap gap-1.5">
          {QUICK.map((q) => (
            <button key={q} onClick={() => send(q)} className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-200">{q}</button>
          ))}
        </div>
        {selected && selected.folder !== 'sent' && (
          <label className="mb-2 flex items-center gap-2 text-xs text-slate-600">
            <input type="checkbox" checked={useContext} onChange={(e) => setUseContext(e.target.checked)} />
            <span className="truncate">About the open email: "{selected.subject || '(no subject)'}"</span>
          </label>
        )}
        <form onSubmit={(e) => { e.preventDefault(); send(input) }} className="flex gap-2">
          <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask something…"
            className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500" />
          <button disabled={busy || !input.trim()} className="rounded-lg bg-indigo-600 px-3 text-white disabled:opacity-50" aria-label="Send">
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </aside>
  )
}
