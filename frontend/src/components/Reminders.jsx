import { useEffect, useState } from 'react'
import { Trash2 } from 'lucide-react'
import { api } from '../api.js'
import { Modal, inputClass } from './ui.jsx'

export default function Reminders({ onClose }) {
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
    <Modal title="Reminders" onClose={onClose}>
      <p className="mb-3 text-xs text-slate-500">Tip: you can also tell the AI assistant "remind me to call Bob tomorrow".</p>
      <form onSubmit={add} className="flex flex-wrap gap-2">
        <input className={`${inputClass} min-w-0 flex-1`} placeholder="Reminder…" value={text} onChange={(e) => setText(e.target.value)} required />
        <input type="datetime-local" className={`${inputClass} w-auto`} value={due} onChange={(e) => setDue(e.target.value)} />
        <button className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">Add</button>
      </form>
      {error && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <ul className="mt-4 divide-y divide-slate-100">
        {items.length === 0 && <li className="py-4 text-center text-sm text-slate-400">No reminders</li>}
        {items.map((r) => {
          const overdue = !r.done && r.due_at && new Date(r.due_at).getTime() < now
          return (
            <li key={r.id} className="flex items-center gap-3 py-2 text-sm">
              <input type="checkbox" checked={r.done} onChange={() => toggle(r)} />
              <div className="flex-1">
                <p className={r.done ? 'text-slate-400 line-through' : ''}>{r.text}</p>
                {r.due_at && (
                  <p className={`text-xs ${overdue ? 'font-medium text-red-600' : 'text-slate-400'}`}>
                    {overdue ? 'Overdue · ' : ''}{new Date(r.due_at).toLocaleString()}
                  </p>
                )}
              </div>
              <button onClick={() => remove(r)} className="text-slate-400 hover:text-red-600" aria-label="Delete reminder">
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          )
        })}
      </ul>
    </Modal>
  )
}
