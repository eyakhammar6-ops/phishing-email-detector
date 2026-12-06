import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Bot, Menu, ShieldCheck } from 'lucide-react'
import { api } from '../api.js'
import { useMedia, useShortcuts } from '../hooks.js'
import { useT } from '../i18n.jsx'
import Sidebar from './Sidebar.jsx'
import MessageList from './MessageList.jsx'
import MessageView from './MessageView.jsx'
import Dashboard from './Dashboard.jsx'
import Compose from './Compose.jsx'
import AutoReply from './AutoReply.jsx'
import Reminders from './Reminders.jsx'
import ChatPanel from './ChatPanel.jsx'
import ShortcutsHelp from './ShortcutsHelp.jsx'
import { Toasts } from './ui.jsx'

const COLLAPSE_KEY = 'phishguard_sidebar_collapsed'

export default function Mailbox({ user, onUserChange, onLogout }) {
  const { t } = useT()
  const isDesktop = useMedia('(min-width: 1024px)')
  const isWide = useMedia('(min-width: 1280px)')

  const [view, setView] = useState('mail') // mail | dashboard
  const [folder, setFolder] = useState('inbox')
  const [query, setQuery] = useState('')
  const [messages, setMessages] = useState([])
  const [listLoading, setListLoading] = useState(true)
  const [counts, setCounts] = useState({})
  const [selectedId, setSelectedId] = useState(null)
  const [selected, setSelected] = useState(null)
  const [modal, setModal] = useState(null) // {type, props}
  const [chatOpen, setChatOpen] = useState(false)
  const [chatRequest, setChatRequest] = useState(null)
  const [toasts, setToasts] = useState([])
  const [mobileNav, setMobileNav] = useState(false)
  const [collapsed, setCollapsed] = useState(() => { try { return localStorage.getItem(COLLAPSE_KEY) === '1' } catch { return false } })
  const [serverConfig, setServerConfig] = useState({ mail_domain: 'phishguard.local' })
  const [dashboardKey, setDashboardKey] = useState(0)
  const searchRef = useRef(null)
  const lastUnread = useRef(null)

  useEffect(() => { api('/config').then(setServerConfig).catch(() => {}) }, [])
  useEffect(() => { try { localStorage.setItem(COLLAPSE_KEY, collapsed ? '1' : '0') } catch { /* ignore */ } }, [collapsed])

  // The user's internet address (e.g. CloudMailin) if they have one, otherwise their PhishGuard address
  const address = serverConfig.public_address && serverConfig.public_address_user === user.username
    ? serverConfig.public_address : user.email

  const dismiss = useCallback((id) => setToasts((all) => all.filter((x) => x.id !== id)), [])
  const notify = useCallback((text, kind = 'info', action = null) => {
    const id = Date.now() + Math.random()
    setToasts((all) => [...all.slice(-2), { id, text, kind, action }])
    setTimeout(() => dismiss(id), kind === 'mail' ? 8000 : 4000)
  }, [dismiss])

  const goFolder = useCallback((f) => {
    setView('mail')
    setFolder(f)
    setSelectedId(null)
    setMobileNav(false)
  }, [])

  const refresh = useCallback(async () => {
    try {
      const [list, c] = await Promise.all([
        api(`/messages?folder=${folder}&q=${encodeURIComponent(query)}`),
        api('/messages/counts'),
      ])
      setMessages(list)
      setCounts(c)
      const unread = (c.inbox || 0) + (c.suspicious || 0)
      document.title = unread ? `(${unread}) PhishGuard Mail` : 'PhishGuard Mail'
      if (lastUnread.current !== null && unread > lastUnread.current) {
        const n = unread - lastUnread.current
        notify(t('newMail', { n }), 'mail', { label: t('open'), onClick: () => goFolder(c.suspicious > 0 && folder === 'suspicious' ? 'suspicious' : 'inbox') })
        setDashboardKey((k) => k + 1)
      }
      lastUnread.current = unread
    } catch (err) {
      notify(err.message, 'error')
    } finally {
      setListLoading(false)
    }
  }, [folder, query, notify, t, goFolder])

  useEffect(() => { setListLoading(true) }, [folder])
  useEffect(() => { refresh() }, [refresh])
  useEffect(() => {
    const timer = setInterval(refresh, 10000) // check for new mail every 10 s
    return () => clearInterval(timer)
  }, [refresh])

  useEffect(() => {
    if (!selectedId) { setSelected(null); return }
    api(`/messages/${selectedId}`).then(setSelected).catch((err) => notify(err.message, 'error'))
  }, [selectedId, notify])

  async function afterAction(updated) {
    if (updated === null) setSelectedId(null)
    else if (updated) setSelected(updated)
    await refresh()
  }

  const askAi = useCallback((type, message) => {
    setChatOpen(true)
    setChatRequest({ type, messageId: message.id, subject: message.subject, nonce: Date.now() })
  }, [])

  const openThreat = useCallback((threat) => {
    setView('mail')
    setFolder(threat.folder)
    setSelectedId(threat.id)
  }, [])

  const close = () => setModal(null)
  const moveSelection = (delta) => {
    if (!messages.length) return
    const i = messages.findIndex((m) => m.id === selectedId)
    const next = messages[Math.min(messages.length - 1, Math.max(0, i === -1 ? 0 : i + delta))]
    if (next) setSelectedId(next.id)
  }

  const shortcuts = useMemo(() => ({
    c: () => setModal({ type: 'compose', props: {} }),
    '/': () => { setView('mail'); setTimeout(() => searchRef.current?.focus(), 0) },
    j: () => view === 'mail' && moveSelection(1),
    k: () => view === 'mail' && moveSelection(-1),
    e: () => selected && selected.folder !== 'sent' && askAi('explain', selected),
    d: () => setView('dashboard'),
    '?': () => setModal({ type: 'shortcuts', props: {} }),
    Escape: () => {
      if (modal) setModal(null)
      else if (chatOpen) setChatOpen(false)
      else if (mobileNav) setMobileNav(false)
      else setSelectedId(null)
    },
  }), [view, selected, modal, chatOpen, mobileNav, messages, selectedId, askAi]) // eslint-disable-line react-hooks/exhaustive-deps
  useShortcuts(shortcuts, isDesktop || !modal)

  const sidebar = (
    <Sidebar
      user={user}
      address={address}
      view={view}
      folder={folder}
      counts={counts}
      collapsed={isDesktop && collapsed}
      onToggleCollapse={() => setCollapsed((v) => !v)}
      onFolder={goFolder}
      onDashboard={() => { setView('dashboard'); setMobileNav(false) }}
      onCompose={() => { setModal({ type: 'compose', props: {} }); setMobileNav(false) }}
      onTool={(type) => {
        setMobileNav(false)
        if (type === 'chat') setChatOpen((o) => !o)
        else setModal({ type, props: {} })
      }}
      onLogout={onLogout}
    />
  )

  const showList = view === 'mail' && (isDesktop || !selectedId)
  const showReader = view === 'mail' && (isDesktop || selectedId)
  const chatAsPanel = chatOpen && isWide

  return (
    <div className="flex h-full overflow-hidden bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {isDesktop ? sidebar : mobileNav && (
        <div className="fixed inset-0 z-40 flex">
          <div className="pg-slide-in-left h-full w-72 max-w-[85vw] shadow-2xl">{sidebar}</div>
          <button className="flex-1 bg-slate-950/50" aria-label="Close menu" onClick={() => setMobileNav(false)} />
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {!isDesktop && (
          <header className="flex items-center gap-3 border-b border-slate-200 px-3 py-2.5 dark:border-slate-800">
            <button onClick={() => setMobileNav(true)} className="rounded-lg p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800" aria-label={t('menu')}>
              <Menu className="h-5 w-5" />
            </button>
            <ShieldCheck className="h-6 w-6 text-indigo-600 dark:text-indigo-400" />
            <span className="font-semibold">PhishGuard</span>
          </header>
        )}

        <div className="flex min-h-0 flex-1">
          {view === 'dashboard' && (
            <main className="min-w-0 flex-1 overflow-y-auto bg-slate-50 dark:bg-slate-950">
              <Dashboard key={dashboardKey} onOpenThreat={openThreat} />
            </main>
          )}

          {showList && (
            <MessageList
              folder={folder}
              messages={messages}
              loading={listLoading}
              selectedId={selectedId}
              onSelect={setSelectedId}
              query={query}
              onQuery={setQuery}
              searchRef={searchRef}
              fullWidth={!isDesktop}
            />
          )}

          {showReader && (
            <main className="min-w-0 flex-1 overflow-y-auto bg-white dark:bg-slate-950">
              <MessageView
                key={selected?.id ?? 'none'}
                message={selected}
                loading={Boolean(selectedId) && !selected}
                onBack={!isDesktop ? () => setSelectedId(null) : null}
                onAction={afterAction}
                onAskAi={askAi}
                onReply={(draft) => setModal({ type: 'compose', props: { initial: draft } })}
                notify={notify}
              />
            </main>
          )}

          {chatAsPanel && (
            <ChatPanel selected={selected} request={chatRequest} onClose={() => setChatOpen(false)}
              onReminderCreated={() => notify(t('reminderSaved'))} />
          )}
        </div>
      </div>

      {chatOpen && !chatAsPanel && (
        <div className="fixed inset-0 z-40 flex justify-end bg-slate-950/40" onMouseDown={() => setChatOpen(false)}>
          <div className="pg-slide-in h-full w-full sm:w-96" onMouseDown={(e) => e.stopPropagation()}>
            <ChatPanel selected={selected} request={chatRequest} onClose={() => setChatOpen(false)}
              onReminderCreated={() => notify(t('reminderSaved'))} />
          </div>
        </div>
      )}

      {!chatOpen && (
        <button onClick={() => setChatOpen(true)}
          className="fixed bottom-5 right-5 z-30 flex items-center gap-2 rounded-full bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-3 text-sm font-medium text-white shadow-lg shadow-indigo-600/30 transition hover:scale-[1.03]">
          <Bot className="h-5 w-5" /> <span className="hidden sm:inline">{t('askAI')}</span>
        </button>
      )}

      {modal?.type === 'compose' && (
        <Compose {...modal.props} mailDomain={serverConfig.mail_domain} onClose={close}
          onSent={() => { close(); notify(t('messageSent')); refresh() }} />
      )}
      {modal?.type === 'autoreply' && (
        <AutoReply user={user} onClose={close} onSaved={(u) => { onUserChange(u); close(); notify(t('autoReplySaved')) }} />
      )}
      {modal?.type === 'reminders' && <Reminders onClose={close} />}
      {modal?.type === 'shortcuts' && <ShortcutsHelp onClose={close} />}

      <Toasts items={toasts} onDismiss={dismiss} />
    </div>
  )
}
