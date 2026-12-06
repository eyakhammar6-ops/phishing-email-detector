import { useEffect, useState } from 'react'
import { AlertTriangle, Send } from 'lucide-react'
import { api } from '../api.js'
import { Modal, inputClass } from './ui.jsx'

export default function Compose({ initial = {}, mailDomain = 'phishguard.local', onClose, onSent }) {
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

  return (
    <Modal title={initial.subject ? 'Reply' : 'New message'} onClose={onClose} wide>
      <form onSubmit={send} className="space-y-3">
        {initial.warning && (
          <p className="flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
            <AlertTriangle className="h-4 w-4" /> {initial.warning}
          </p>
        )}
        {initial.body && (
          <p className="rounded-lg bg-indigo-50 px-3 py-2 text-xs text-indigo-800">
            Draft written by the AI. Read and edit it: nothing is sent until you press Send.
          </p>
        )}
        <input list="pg-users" className={inputClass} placeholder="To" value={form.to} onChange={update('to')} required />
        {form.to.includes('@') && !form.to.trim().toLowerCase().endsWith(`@${mailDomain}`) && (
          <p className="text-xs text-amber-700">This recipient is outside your organization.</p>
        )}
        <datalist id="pg-users">
          {users.map((u) => <option key={u.username} value={u.email}>{u.display_name}</option>)}
        </datalist>
        <input className={inputClass} placeholder="Subject" value={form.subject} onChange={update('subject')} />
        <textarea className={`${inputClass} min-h-[220px]`} placeholder="Write your message…" value={form.body} onChange={update('body')} />
        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <div className="flex justify-end">
          <button disabled={busy} className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60">
            <Send className="h-4 w-4" /> {busy ? 'Sending…' : 'Send'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
