import { useEffect, useState } from 'react'
import { AlertTriangle, Send, Sparkles } from 'lucide-react'
import { api } from '../api.js'
import { useT } from '../i18n.jsx'
import { Modal, inputClass, primaryButtonClass } from './ui.jsx'

export default function Compose({ initial = {}, mailDomain = 'phishguard.local', onClose, onSent }) {
  const { t } = useT()
  const [form, setForm] = useState({ to: initial.to || '', subject: initial.subject || '', body: initial.body || '' })
  const [users, setUsers] = useState([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => { api('/auth/users').then(setUsers).catch(() => {}) }, [])

  const update = (key) => (e) => setForm({ ...form, [key]: e.target.value })

  async function send(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await api('/messages/send', { method: 'POST', body: form })
      onSent()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const outside = form.to.includes('@') && !form.to.trim().toLowerCase().endsWith(`@${mailDomain}`)

  return (
    <Modal title={initial.subject ? t('reply') : t('newMessage')} onClose={onClose} wide>
      <form onSubmit={send} className="space-y-3"
        onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) send(e) }}>
        {initial.warning && (
          <p className="flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
            <AlertTriangle className="h-4 w-4" /> {initial.warning}
          </p>
        )}
        {initial.body && (
          <p className="flex items-center gap-2 rounded-lg bg-indigo-50 px-3 py-2 text-xs text-indigo-800 dark:bg-indigo-500/10 dark:text-indigo-300">
            <Sparkles className="h-4 w-4 shrink-0" /> {t('aiDraftNote')}
          </p>
        )}
        <input list="pg-users" className={inputClass} placeholder={t('toPh')} value={form.to} onChange={update('to')} required autoFocus={!initial.to} />
        {outside && <p className="text-xs text-amber-700 dark:text-amber-400">{t('outsideOrg')}</p>}
        <datalist id="pg-users">
          {users.map((u) => <option key={u.username} value={u.email}>{u.display_name}</option>)}
        </datalist>
        <input className={inputClass} placeholder={t('subjectPh')} value={form.subject} onChange={update('subject')} />
        <textarea className={`${inputClass} min-h-[240px] resize-y`} placeholder={t('bodyPh')} value={form.body} onChange={update('body')} />
        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">{error}</p>}
        <div className="flex items-center justify-between gap-2">
          <span className="hidden text-xs text-slate-400 sm:inline">Ctrl + Enter</span>
          <button disabled={busy} className={primaryButtonClass}>
            <Send className="h-4 w-4" /> {busy ? t('sending') : t('send')}
          </button>
        </div>
      </form>
    </Modal>
  )
}
