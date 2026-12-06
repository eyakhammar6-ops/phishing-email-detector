import { Search } from 'lucide-react'
import { formatDate } from '../api.js'
import { RiskBadge } from './ui.jsx'

const TITLES = { inbox: 'Inbox', suspicious: 'Suspicious', sent: 'Sent', trash: 'Trash' }

export default function MessageList({ folder, messages, selectedId, onSelect, query, onQuery }) {
  return (
    <section className="flex w-80 shrink-0 flex-col border-r border-slate-200 bg-white xl:w-96">
      <div className="border-b border-slate-200 p-3">
        <h2 className="mb-2 font-semibold">{TITLES[folder]}</h2>
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
          <input value={query} onChange={(e) => onQuery(e.target.value)} placeholder="Search mail"
            className="w-full rounded-lg bg-slate-100 py-2 pl-8 pr-3 text-sm outline-none focus:bg-white focus:ring-2 focus:ring-indigo-100" />
        </div>
        {folder === 'suspicious' && (
          <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
            Emails PhishGuard moved here because they look dangerous. Don't click their links.
          </p>
        )}
      </div>

      <ul className="flex-1 overflow-y-auto">
        {messages.length === 0 && <li className="p-6 text-center text-sm text-slate-400">No messages</li>}
        {messages.map((m) => {
          const who = folder === 'sent' ? `To: ${m.to_address}` : (m.from_name || m.from_address)
          return (
            <li key={m.id}>
              <button onClick={() => onSelect(m.id)}
                className={`block w-full border-b border-slate-100 px-4 py-3 text-left hover:bg-slate-50 ${selectedId === m.id ? 'bg-indigo-50' : ''}`}>
                <div className="flex items-center gap-2">
                  {!m.is_read && <span className="h-2 w-2 shrink-0 rounded-full bg-indigo-600" />}
                  <span className={`flex-1 truncate text-sm ${m.is_read ? 'text-slate-700' : 'font-semibold'}`}>{who}</span>
                  <span className="shrink-0 text-xs text-slate-400">{formatDate(m.created_at)}</span>
                </div>
                <div className="mt-0.5 flex items-center gap-2">
                  <span className={`flex-1 truncate text-sm ${m.is_read ? 'text-slate-600' : 'font-medium'}`}>{m.subject || '(no subject)'}</span>
                  {folder !== 'sent' && m.verdict !== 'safe' && <RiskBadge verdict={m.verdict} score={m.risk_score} small />}
                </div>
                <p className="mt-0.5 truncate text-xs text-slate-400">{m.preview}</p>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
