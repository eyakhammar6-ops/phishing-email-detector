import { useCallback, useEffect, useState } from 'react'
import { Bot } from 'lucide-react'
import { api } from '../api.js'
import Sidebar from './Sidebar.jsx'
import MessageList from './MessageList.jsx'
import MessageView from './MessageView.jsx'
import Compose from './Compose.jsx'
import AutoReply from './AutoReply.jsx'
import Reminders from './Reminders.jsx'
import ChatPanel from './ChatPanel.jsx'

export default function Mailbox({ user, onUserChange, onLogout }) {
  const [folder, setFolder] = useState('inbox')
  const [query, setQuery] = useState('')
  const [messages, setMessages] = useState([])
  const [counts, setCounts] = useState({})
  const [selectedId, setSelectedId] = useState(null)
  const [selected, setSelected] = useState(null)
  const [modal, setModal] = useState(null) // {type, props}
  const [chatOpen, setChatOpen] = useState(false)
  const [chatRequest, setChatRequest] = useState(null)
  const [toast, setToast] = useState(null)
  const [serverConfig, setServerConfig] = useState({ mail_domain: 'phishguard.local' })

  useEffect(() => { api('/config').then(setServerConfig).catch(() => {}) }, [])
  // The user's internet address (e.g. CloudMailin) if they have one, otherwise their PhishGuard address
  const address = serverConfig.public_address && serverConfig.public_address_user === user.username
    ? serverConfig.public_address : user.email

  const notify = useCallback((text, kind = 'info') => {
    setToast({ text, kind })
    setTimeout(() => setToast(null), 4000)
  }, [])

  const refresh = useCallback(async () => {
    try {
      const [list, c] = await Promise.all([
        api(`/messages?folder=${folder}&q=${encodeURIComponent(query)}`),
        api('/messages/counts'),
      ])
      setMessages(list)
      setCounts(c)
    } catch (err) {
      notify(err.message, 'error')
    }
  }, [folder, query, notify])

  useEffect(() => { refresh() }, [refresh])
  useEffect(() => {
    const t = setInterval(refresh, 10000) // check for new mail every 10 s
    return () => clearInterval(t)
  }, [refresh])

  useEffect(() => {
    if (!selectedId) { setSelected(null); return }
    api(`/messages/${selectedId}`).then(setSelected).catch((err) => notify(err.message, 'error'))
  }, [selectedId, notify])

  function changeFolder(f) {
    setFolder(f)
    setSelectedId(null)
  }

  async function afterAction(updated) {
    if (updated === null) setSelectedId(null)
    else if (updated) setSelected(updated)
    await refresh()
  }

  function askAi(type, message) {
    setChatOpen(true)
    setChatRequest({ type, messageId: message.id, subject: message.subject, nonce: Date.now() })
  }

  const close = () => setModal(null)

  return (
    <div className="flex h-full overflow-hidden">
      <Sidebar
        user={user}
        address={address}
        folder={folder}
        counts={counts}
        onFolder={changeFolder}
        onCompose={() => setModal({ type: 'compose', props: {} })}
        onTool={(type) => (type === 'chat' ? setChatOpen((o) => !o) : setModal({ type, props: {} }))}
        onLogout={onLogout}
      />

      <MessageList
        folder={folder}
        messages={messages}
        selectedId={selectedId}
        onSelect={setSelectedId}
        query={query}
        onQuery={setQuery}
      />

      <main className="min-w-0 flex-1 overflow-y-auto bg-white">
        <MessageView
          key={selected?.id ?? 'none'}
          message={selected}
          onAction={afterAction}
          onAskAi={askAi}
          onReply={(draft) => setModal({ type: 'compose', props: { initial: draft } })}
          notify={notify}
        />
      </main>

      {chatOpen && (
        <ChatPanel
          selected={selected}
          request={chatRequest}
          onClose={() => setChatOpen(false)}
          onReminderCreated={() => notify('Reminder saved')}
        />
      )}

      {!chatOpen && (
        <button onClick={() => setChatOpen(true)}
          className="fixed bottom-5 right-5 z-30 flex items-center gap-2 rounded-full bg-indigo-600 px-4 py-3 text-sm font-medium text-white shadow-lg hover:bg-indigo-700">
          <Bot className="h-5 w-5" /> Ask PhishGuard AI
        </button>
      )}

      {modal?.type === 'compose' && (
        <Compose {...modal.props} mailDomain={serverConfig.mail_domain} onClose={close} onSent={() => { close(); notify('Message sent'); refresh() }} />
      )}
      {modal?.type === 'autoreply' && (
        <AutoReply user={user} onClose={close} onSaved={(u) => { onUserChange(u); close(); notify('Auto-reply saved') }} />
      )}
      {modal?.type === 'reminders' && <Reminders onClose={close} />}

      {toast && (
        <div className={`fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-lg px-4 py-2 text-sm text-white shadow-lg ${toast.kind === 'error' ? 'bg-red-600' : 'bg-slate-800'}`}>
          {toast.text}
        </div>
      )}
    </div>
  )
}
