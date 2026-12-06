import { useEffect, useState } from 'react'
import { BellOff, Trash2 } from 'lucide-react'
import { api } from '../api.js'
import { useT } from '../i18n.jsx'
import { Modal, inputClass, primaryButtonClass } from './ui.jsx'

export default function Reminders({ onClose }) {
  const { t } = useT()
  const [items, setItems] = useState([])
  const [text, setText] = useState('')
  const [due, setDue] = useState('')
  const [error, setError] = useState('')

  const load = () => api('/reminders').then(setItems).catch((e) => setError(e.message))
  useEffect(() => { load() }, [])

  async function add(e) {
    e.preventDefault()
    try {
      await api('/reminders', { method: 'POST', body: { text, due_at: due ? new Date(due).toISOString() : null } })
      setText('')
      setDue('')
      load()
    } catch (err) { setError(err.message) }
  }

  async function toggle(r) {
    await api(`/reminders/${r.id}`, { method: 'PATCH', body: { done: !r.done } }).catch((e) => setError(e.message))
    load()
  }

  async function remove(r) {
    await api(`/reminders/${r.id}`, { method: 'DELETE' }).catch((e) => setError(e.message))
    load()
  }

  const now = Date.now()
  return (
    <Modal title={t('remindersTitle')} onClose={onClose}>
      <p className="mb-3 text-xs text-slate-500 dark:text-slate-400">{t('reminderTip')}</p>
      <form onSubmit={add} className="flex flex-wrap gap-2">
        <input className={`${inputClass} min-w-0 flex-1`} placeholder={t('reminderPh')} value={text} onChange={(e) => setText(e.target.value)} required />
        <input type="datetime-local" className={`${inputClass} w-auto`} value={due} onChange={(e) => setDue(e.target.value)} />
        <button className={primaryButtonClass}>{t('add')}</button>
      </form>
      {error && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">{error}</p>}
      <ul className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
        {items.length === 0 && (
          <li className="flex flex-col items-center gap-2 py-6 text-sm text-slate-400"><BellOff className="h-6 w-6" /> {t('noReminders')}</li>
        )}
        {items.map((r) => {
          const overdue = !r.done && r.due_at && new Date(r.due_at).getTime() < now
          return (
            <li key={r.id} className="flex items-center gap-3 py-2.5 text-sm">
              <input type="checkbox" className="h-4 w-4 accent-indigo-600" checked={r.done} onChange={() => toggle(r)} />
              <div className="flex-1">
                <p className={r.done ? 'text-slate-400 line-through' : ''}>{r.text}</p>
                {r.due_at && (
                  <p className={`text-xs ${overdue ? 'font-medium text-red-600 dark:text-red-400' : 'text-slate-400'}`}>
                    {overdue ? `${t('overdue')} · ` : ''}{new Date(r.due_at).toLocaleString()}
                  </p>
                )}
              </div>
              <button onClick={() => remove(r)} className="rounded p-1 text-slate-400 hover:text-red-600" aria-label={t('delete')}>
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          )
        })}
      </ul>
    </Modal>
  )
}
