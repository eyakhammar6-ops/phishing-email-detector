import { Bell, Bot, Inbox, LogOut, MailCheck, PenSquare, Send, ShieldAlert, ShieldCheck, Trash2 } from 'lucide-react'

const FOLDERS = [
  { id: 'inbox', label: 'Inbox', icon: Inbox },
  { id: 'suspicious', label: 'Suspicious', icon: ShieldAlert },
  { id: 'sent', label: 'Sent', icon: Send },
  { id: 'trash', label: 'Trash', icon: Trash2 },
]

const TOOLS = [
  { id: 'chat', label: 'AI assistant', icon: Bot },
  { id: 'reminders', label: 'Reminders', icon: Bell },
  { id: 'autoreply', label: 'Auto-reply', icon: MailCheck },
]

export default function Sidebar({ user, address, folder, counts, onFolder, onCompose, onTool, onLogout }) {
  const item = 'flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm'
  const initials = user.display_name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase()
  return (
    <aside className="flex w-56 shrink-0 flex-col border-r border-slate-200 bg-slate-50">
      <div className="flex items-center gap-2 px-4 py-4">
        <ShieldCheck className="h-7 w-7 text-indigo-600" />
        <span className="font-semibold">PhishGuard</span>
      </div>

      <div className="px-3">
        <button onClick={onCompose}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-2.5 text-sm font-medium text-white hover:bg-indigo-700">
          <PenSquare className="h-4 w-4" /> Compose
        </button>
      </div>

      <nav className="mt-4 space-y-0.5 px-2">
        {FOLDERS.map(({ id, label, icon: Icon }) => (
          <button key={id} onClick={() => onFolder(id)}
            className={`${item} ${folder === id ? 'bg-indigo-100 font-medium text-indigo-800' : 'text-slate-700 hover:bg-slate-200/60'}`}>
            <Icon className={`h-4 w-4 ${id === 'suspicious' ? 'text-amber-600' : ''}`} />
            <span className="flex-1 text-left">{label}</span>
            {counts[id] > 0 && <span className="text-xs font-semibold">{counts[id]}</span>}
          </button>
        ))}
      </nav>

      <nav className="mt-4 space-y-0.5 border-t border-slate-200 px-2 pt-4">
        {TOOLS.map(({ id, label, icon: Icon }) => (
          <button key={id} onClick={() => onTool(id)} className={`${item} text-slate-700 hover:bg-slate-200/60`}>
            <Icon className="h-4 w-4" />
            <span>{label}</span>
            {id === 'autoreply' && user.auto_reply_enabled && <span className="ml-auto h-2 w-2 rounded-full bg-emerald-500" title="On" />}
          </button>
        ))}
      </nav>

      <div className="mt-auto flex items-center gap-2 border-t border-slate-200 p-3">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-semibold text-white">
          {initials}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{user.display_name}</p>
          <p className="truncate text-xs text-slate-500" title={address}>{address}</p>
        </div>
        <button onClick={onLogout} className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700" title="Sign out" aria-label="Sign out">
          <LogOut className="h-4 w-4" />
        </button>
      </div>
    </aside>
  )
}
