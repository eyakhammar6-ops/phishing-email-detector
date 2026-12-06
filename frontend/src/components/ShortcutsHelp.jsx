import { useT } from '../i18n.jsx'
import { Modal } from './ui.jsx'

const KEYS = [['C', 'sc_compose'], ['/', 'sc_search'], ['J', 'sc_next'], ['K', 'sc_prev'], ['E', 'sc_explain'],
  ['D', 'sc_dashboard'], ['?', 'sc_help'], ['Esc', 'sc_close']]

export default function ShortcutsHelp({ onClose }) {
  const { t } = useT()
  return (
    <Modal title={t('shortcutsTitle')} onClose={onClose}>
      <ul className="grid gap-2 sm:grid-cols-2">
        {KEYS.map(([key, label]) => (
          <li key={key} className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2 text-sm dark:bg-slate-800/60">
            <span>{t(label)}</span>
            <kbd className="min-w-8 rounded-md border border-slate-300 bg-white px-2 py-0.5 text-center font-mono text-xs shadow-sm dark:border-slate-600 dark:bg-slate-900">{key}</kbd>
          </li>
        ))}
      </ul>
    </Modal>
  )
}
