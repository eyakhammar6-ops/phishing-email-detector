import { useState } from 'react'
import { ShieldCheck } from 'lucide-react'
import { api, setToken } from '../api.js'

export default function Login({ onLogin }) {
  const [mode, setMode] = useState('login')
  const [form, setForm] = useState({ username: '', display_name: '', password: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const update = (key) => (e) => setForm({ ...form, [key]: e.target.value })

  async function submit(e) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const body = mode === 'login'
        ? { username: form.username, password: form.password }
        : { ...form, username: form.username.trim().toLowerCase() }
      const res = await api(`/auth/${mode}`, { method: 'POST', body })
      setToken(res.token)
      onLogin(res.user)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const input = 'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100'

  return (
    <div className="flex min-h-full items-center justify-center p-4">
      <form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-2xl bg-white p-8 shadow-sm ring-1 ring-slate-200">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-8 w-8 text-indigo-600" />
          <div>
            <h1 className="text-xl font-semibold">PhishGuard Mail</h1>
            <p className="text-xs text-slate-500">Email with an AI security assistant</p>
          </div>
        </div>

        <div className="flex rounded-lg bg-slate-100 p-1 text-sm">
          {['login', 'register'].map((m) => (
            <button key={m} type="button" onClick={() => setMode(m)}
              className={`flex-1 rounded-md py-1.5 ${mode === m ? 'bg-white font-medium shadow-sm' : 'text-slate-500'}`}>
              {m === 'login' ? 'Sign in' : 'Create account'}
            </button>
          ))}
        </div>

        <label className="block space-y-1 text-sm">
          <span className="text-slate-600">Username</span>
          <input className={input} value={form.username} onChange={update('username')} autoComplete="username" required />
        </label>
        {mode === 'register' && (
          <label className="block space-y-1 text-sm">
            <span className="text-slate-600">Full name</span>
            <input className={input} value={form.display_name} onChange={update('display_name')} required />
          </label>
        )}
        <label className="block space-y-1 text-sm">
          <span className="text-slate-600">Password</span>
          <input type="password" className={input} value={form.password} onChange={update('password')}
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required minLength={mode === 'register' ? 6 : 1} />
        </label>

        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

        <button disabled={busy} className="w-full rounded-lg bg-indigo-600 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60">
          {busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}
        </button>
      </form>
    </div>
  )
}
