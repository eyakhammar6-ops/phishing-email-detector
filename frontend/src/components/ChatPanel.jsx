import { useEffect, useRef, useState } from 'react'
import { Bot, Send, Sparkles, X } from 'lucide-react'
import { api } from '../api.js'
import { useT } from '../i18n.jsx'
import { Markdown } from './ui.jsx'

export default function ChatPanel({ selected, request, onClose, onReminderCreated }) {
  const { t } = useT()
  const [turns, setTurns] = useState([{ role: 'assistant', content: t('chatHello') }])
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
      ask(t('explainThis', { subject: request.subject || t('noSubject') }), () =>
        api(`/chat/explain/${request.messageId}`, { method: 'POST' }))
    }
  }, [request]) // eslint-disable-line react-hooks/exhaustive-deps

  async function ask(shownText, call) {
    setTurns((all) => [...all, { role: 'user', content: shownText }])
    setBusy(true)
    try {
      const res = await call()
      setTurns((all) => [...all, { role: 'assistant', content: res.reply, source: res.source }])
      if (res.reminder_created) onReminderCreated?.()
    } catch (err) {
      setTurns((all) => [...all, { role: 'assistant', content: `Error: ${err.message}`, source: 'error' }])
    } finally {
      setBusy(false)
    }
  }

  function send(text) {
    const message = text.trim()
    if (!message || busy) return
    setInput('')
    const history = turns.slice(1).filter((x) => x.source !== 'error').map(({ role, content }) => ({ role, content }))
    ask(message, () => api('/chat', {
      method: 'POST',
      body: { message, message_id: useContext && selected && selected.folder !== 'sent' ? selected.id : null, history: history.slice(-10) },
    }))
  }

  const online = status?.online && status?.model_installed
  return (
    <aside className="flex h-full w-full shrink-0 flex-col border-l border-slate-200 bg-slate-50 xl:w-96 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center gap-3 border-b border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white"><Bot className="h-5 w-5" /></span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">{t('chatTitle')}</p>
          <p className="flex items-center gap-1.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
            <span className={`h-1.5 w-1.5 rounded-full ${status === null ? 'bg-slate-400' : online ? 'bg-emerald-500' : 'bg-amber-500'}`} />
            {status === null ? t('modelChecking')
              : online ? t('modelLocal', { model: status.model })
              : status.online ? t('modelNotInstalled', { model: status.model })
              : t('modelOffline')}
          </p>
        </div>
        <button onClick={onClose} className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Close assistant">
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {turns.map((x, i) => (
          <div key={i} className={`pg-fade-up flex ${x.role === 'user' ? 'justify-end' : ''}`}>
            <div className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm shadow-sm ${x.role === 'user'
              ? 'rounded-br-md bg-gradient-to-br from-indigo-600 to-violet-600 text-white'
              : 'rounded-bl-md bg-white ring-1 ring-slate-200 dark:bg-slate-800 dark:ring-slate-700'}`}>
              {x.role === 'assistant' ? <Markdown text={x.content} /> : x.content}
            </div>
          </div>
        ))}
        {busy && (
          <div className="flex w-16 items-center justify-center gap-1 rounded-2xl bg-white px-3 py-3 ring-1 ring-slate-200 dark:bg-slate-800 dark:ring-slate-700">
            {[0, 1, 2].map((i) => <span key={i} className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-400" style={{ animationDelay: `${i * 120}ms` }} />)}
          </div>
        )}
        <div ref={endRef} />
      </div>

      <div className="border-t border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-2 flex flex-wrap gap-1.5">
          {['quick1', 'quick2', 'quick3', 'quick4'].map((k) => (
            <button key={k} onClick={() => send(t(k))}
              className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-700 transition hover:bg-indigo-50 hover:text-indigo-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-indigo-500/15 dark:hover:text-indigo-300">
              <Sparkles className="h-3 w-3" /> {t(k)}
            </button>
          ))}
        </div>
        {selected && selected.folder !== 'sent' && (
          <label className="mb-2 flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
            <input type="checkbox" className="accent-indigo-600" checked={useContext} onChange={(e) => setUseContext(e.target.checked)} />
            <span className="truncate">{t('aboutEmail', { subject: selected.subject || t('noSubject') })}</span>
          </label>
        )}
        <form onSubmit={(e) => { e.preventDefault(); send(input) }} className="flex gap-2">
          <input value={input} onChange={(e) => setInput(e.target.value)} placeholder={t('askPh')}
            className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950" />
          <button disabled={busy || !input.trim()} className="rounded-xl bg-indigo-600 px-3 text-white transition hover:bg-indigo-700 disabled:opacity-50" aria-label={t('send')}>
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </aside>
  )
}
