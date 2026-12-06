import { useState } from 'react'
import { api } from '../api.js'
import { Modal, inputClass } from './ui.jsx'

export default function AutoReply({ user, onClose, onSaved }) {
  const [enabled, setEnabled] = useState(user.auto_reply_enabled)
  const [text, setText] = useState(user.auto_reply_text ||
    "Hello,\n\nI'm currently away and will answer your message when I'm back.\n\nBest regards,\n" + user.display_name)
  const [error, setError] = useState('')

  async function save() {
    try {
      onSaved(await api('/auth/auto-reply', { method: 'PUT', body: { enabled, text } }))
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <Modal title="Auto-reply (out of office)" onClose={onClose}>
      <label className="flex items-center gap-2 text-sm font-medium">
        <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
        Automatically reply to new messages
      </label>
      <textarea className={`${inputClass} mt-3 min-h-[140px]`} value={text} onChange={(e) => setText(e.target.value)} />
      <div className="mt-3 rounded-lg bg-indigo-50 px-3 py-2 text-xs text-indigo-900">
        <p className="font-medium">Safety rules built in:</p>
        <ul className="ml-4 list-disc">
          <li>No auto-reply to suspicious or dangerous emails (it would confirm your address to attackers).</li>
          <li>No auto-reply to other automatic replies (prevents infinite loops).</li>
          <li>No auto-reply to addresses outside your organization.</li>
        </ul>
      </div>
      {error && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <div className="mt-4 flex justify-end">
        <button onClick={save} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">Save</button>
      </div>
    </Modal>
  )
}
