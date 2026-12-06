import {
  Bell, Bot, ChevronsLeft, ChevronsRight, Inbox, Keyboard, LayoutDashboard, LogOut, MailCheck, PenSquare, Send,
  ShieldAlert, ShieldCheck, Trash2,
} from 'lucide-react'
import { useT } from '../i18n.jsx'
import { Preferences } from './ui.jsx'

const FOLDERS = [
  { id: 'inbox', key: 'inbox', icon: Inbox },
  { id: 'suspicious', key: 'suspicious', icon: ShieldAlert },
  { id: 'sent', key: 'sent', icon: Send },
  { id: 'trash', key: 'trash', icon: Trash2 },
]

const TOOLS = [
  { id: 'chat', key: 'aiAssistant', icon: Bot },
  { id: 'reminders', key: 'reminders', icon: Bell },
  { id: 'autoreply', key: 'autoReply', icon: MailCheck },
  { id: 'shortcuts', key: 'shortcuts', icon: Keyboard },
]

export default function Sidebar({
  user, address, view, folder, counts, collapsed, onToggleCollapse, onFolder, onDashboard, onCompose, onTool, onLogout,
}) {
  const { t } = useT()
  const initials = user.display_name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase()
  const item = `group relative flex w-full items-center rounded-lg text-sm transition ${collapsed ? 'justify-center px-2 py-2.5' : 'gap-3 px-3 py-2'}`
  const active = 'bg-indigo-100 font-medium text-indigo-800 dark:bg-indigo-500/15 dark:text-indigo-200'
  const idle = 'text-slate-700 hover:bg-slate-200/60 dark:text-slate-300 dark:hover:bg-slate-800'

  return (
    <aside className={`flex h-full shrink-0 flex-col border-r border-slate-200 bg-slate-50 transition-[width] duration-200 dark:border-slate-800 dark:bg-slate-900 ${collapsed ? 'w-[68px]' : 'w-64'}`}>
      <div className={`flex items-center py-4 ${collapsed ? 'justify-center px-2' : 'gap-2 px-4'}`}>
        <ShieldCheck className="h-7 w-7 shrink-0 text-indigo-600 dark:text-indigo-400" />
        {!collapsed && <span className="text-lg font-semibold tracking-tight">PhishGuard</span>}
      </div>

      <div className="px-3">
        <button onClick={onCompose} title={t('compose')}
          className={`flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 py-2.5 text-sm font-medium text-white shadow-md shadow-indigo-600/20 transition hover:brightness-110 ${collapsed ? 'px-0' : ''}`}>
          <PenSquare className="h-4 w-4" /> {!collapsed && t('compose')}
        </button>
      </div>

      <nav className="mt-4 space-y-0.5 px-2" aria-label="Folders">
        {FOLDERS.map(({ id, key, icon: Icon }) => {
          const isActive = view === 'mail' && folder === id
          return (
            <button key={id} onClick={() => onFolder(id)} title={collapsed ? t(key) : undefined}
              className={`${item} ${isActive ? active : idle}`}>
              <Icon className={`h-4 w-4 shrink-0 ${id === 'suspicious' ? 'text-amber-600 dark:text-amber-400' : ''}`} />
              {!collapsed && <span className="flex-1 truncate text-left">{t(key)}</span>}
              {counts[id] > 0 && (collapsed
                ? <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-indigo-600" />
                : <span className={`rounded-full px-1.5 text-xs font-semibold ${id === 'suspicious' ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300' : 'bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300'}`}>{counts[id]}</span>)}
            </button>
          )
        })}
      </nav>

      <nav className="mt-3 space-y-0.5 border-t border-slate-200 px-2 pt-3 dark:border-slate-800" aria-label="Tools">
        <button onClick={onDashboard} title={collapsed ? t('dashboard') : undefined}
          className={`${item} ${view === 'dashboard' ? active : idle}`}>
          <LayoutDashboard className="h-4 w-4 shrink-0" />
          {!collapsed && <span className="truncate">{t('dashboard')}</span>}
        </button>
        {TOOLS.map(({ id, key, icon: Icon }) => (
          <button key={id} onClick={() => onTool(id)} title={collapsed ? t(key) : undefined} className={`${item} ${idle}`}>
            <Icon className="h-4 w-4 shrink-0" />
            {!collapsed && <span className="truncate">{t(key)}</span>}
            {id === 'autoreply' && user.auto_reply_enabled && <span className={`h-2 w-2 rounded-full bg-emerald-500 ${collapsed ? 'absolute right-1.5 top-1.5' : 'ml-auto'}`} />}
          </button>
        ))}
      </nav>

      <div className="mt-auto space-y-3 border-t border-slate-200 p-3 dark:border-slate-800">
        {!collapsed && <Preferences compact />}
        <div className={`flex items-center ${collapsed ? 'flex-col gap-2' : 'gap-2'}`}>
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-xs font-semibold text-white" title={user.display_name}>
            {initials}
          </span>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{user.display_name}</p>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400" title={address}>{address}</p>
            </div>
          )}
          <button onClick={onLogout} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200" title={t('signOut')} aria-label={t('signOut')}>
            <LogOut className="h-4 w-4" />
          </button>
        </div>
        {onToggleCollapse && (
          <button onClick={onToggleCollapse} className="hidden w-full items-center justify-center gap-1 rounded-lg py-1 text-xs text-slate-400 hover:bg-slate-200/60 hover:text-slate-700 lg:flex dark:hover:bg-slate-800 dark:hover:text-slate-200"
            title={collapsed ? t('expand') : t('collapse')}>
            {collapsed ? <ChevronsRight className="h-4 w-4" /> : <><ChevronsLeft className="h-4 w-4" /> {t('collapse')}</>}
          </button>
        )}
      </div>
    </aside>
  )
}
