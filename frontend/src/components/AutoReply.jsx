import { useState } from 'react'
import { ShieldCheck } from 'lucide-react'
import { api } from '../api.js'
import { useT } from '../i18n.jsx'
import { Modal, inputClass, primaryButtonClass } from './ui.jsx'

export default function AutoReply({ user, onClose, onSaved }) {
  const { t } = useT()
  const [enabled, setEnabled] = useState(user.auto_reply_enabled)
  const [text, setText] = useState(user.auto_reply_text || t('autoReplyDefault', { name: user.display_name }))
  const [error, setError] = useState('')

  async function save() {
    try {
      onSaved(await api('/auth/auto-reply', { method: 'PUT', body: { enabled, text } }))
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <Modal title={t('autoReplyTitle')} onClose={onClose}>
      <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl bg-slate-50 p-3 text-sm font-medium dark:bg-slate-800/60">
        {t('autoReplyEnable')}
        <span className="relative inline-flex">
          <input type="checkbox" className="peer sr-only" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
          <span className="h-6 w-11 rounded-full bg-slate-300 transition peer-checked:bg-indigo-600 dark:bg-slate-600" />
          <span className="absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition peer-checked:translate-x-5" />
        </span>
      </label>
      <textarea className={`${inputClass} mt-3 min-h-[140px]`} value={text} onChange={(e) => setText(e.target.value)} />
      <div className="mt-3 rounded-xl bg-indigo-50 px-3 py-2 text-xs text-indigo-900 dark:bg-indigo-500/10 dark:text-indigo-200">
        <p className="flex items-center gap-1.5 font-medium"><ShieldCheck className="h-4 w-4" /> {t('safetyRules')}</p>
        <ul className="ml-5 mt-1 list-disc space-y-0.5">
          <li>{t('rule1')}</li><li>{t('rule2')}</li><li>{t('rule3')}</li>
        </ul>
      </div>
      {error && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">{error}</p>}
      <div className="mt-4 flex justify-end">
        <button onClick={save} className={primaryButtonClass}>{t('save')}</button>
      </div>
    </Modal>
  )
}
