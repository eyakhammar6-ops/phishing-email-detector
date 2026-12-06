import { useEffect, useState } from 'react'
import { ShieldCheck } from 'lucide-react'
import { api, getToken, setToken } from './api.js'
import Login from './components/Login.jsx'
import Mailbox from './components/Mailbox.jsx'

export default function App() {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(Boolean(getToken()))

  useEffect(() => {
    const onLogout = () => setUser(null)
    window.addEventListener('phishguard-logout', onLogout)
    if (getToken()) {
      api('/auth/me')
        .then(setUser)
        .catch(() => setToken(null))
        .finally(() => setLoading(false))
    }
    return () => window.removeEventListener('phishguard-logout', onLogout)
  }, [])

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <ShieldCheck className="h-10 w-10 animate-pulse text-indigo-500" />
      </div>
    )
  }
  if (!user) return <Login onLogin={setUser} />

  return (
    <Mailbox
      user={user}
      onUserChange={setUser}
      onLogout={() => { setToken(null); setUser(null); document.title = 'PhishGuard Mail' }}
    />
  )
}
