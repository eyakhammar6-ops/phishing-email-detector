import { useState } from 'react'
import { Bot, Eye, Link2, ShieldCheck, ShieldAlert } from 'lucide-react'
import { api, setToken } from '../api.js'
import { useT } from '../i18n.jsx'
import { Preferences, inputClass, primaryButtonClass } from './ui.jsx'

export default function Login({ onLogin }) {
  const { t } = useT()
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

  const features = [[ShieldAlert, t('feat1')], [Link2, t('feat2')], [Bot, t('feat3')], [Eye, t('feat4')]]

  return (
    <div className="flex min-h-full">
      {/* Left: presentation (large screens) */}
      <div className="relative hidden w-1/2 overflow-hidden bg-gradient-to-br from-indigo-700 via-indigo-600 to-violet-600 p-12 text-white lg:flex lg:flex-col">
        <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-white/10 blur-3xl" />
        <div className="absolute -bottom-32 -left-16 h-96 w-96 rounded-full bg-violet-400/20 blur-3xl" />
        <div className="relative flex items-center gap-2 text-lg font-semibold">
          <ShieldCheck className="h-8 w-8" /> PhishGuard Mail
        </div>
        <div className="relative my-auto max-w-md">
          <h1 className="text-4xl font-bold leading-tight">{t('heroTitle')}</h1>
          <p className="mt-4 text-lg text-indigo-100">{t('heroSub')}</p>
          <ul className="mt-10 space-y-4">
            {features.map(([Icon, text]) => (
              <li key={text} className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/15"><Icon className="h-5 w-5" /></span>
                <span>{text}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Right: form */}
      <div className="flex flex-1 flex-col bg-slate-50 dark:bg-slate-950">
        <div className="flex justify-end p-4"><Preferences /></div>
        <div className="flex flex-1 items-center justify-center p-4">
          <form onSubmit={submit} className="pg-fade-up w-full max-w-sm space-y-4 rounded-2xl bg-white p-8 shadow-xl shadow-slate-200/50 ring-1 ring-slate-200 dark:bg-slate-900 dark:shadow-none dark:ring-slate-800">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-9 w-9 text-indigo-600 dark:text-indigo-400" />
              <div>
                <h1 className="text-xl font-semibold">PhishGuard Mail</h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">{t('tagline')}</p>
              </div>
            </div>

            <div className="flex rounded-lg bg-slate-100 p-1 text-sm dark:bg-slate-800">
              {['login', 'register'].map((m) => (
                <button key={m} type="button" onClick={() => setMode(m)}
                  className={`flex-1 rounded-md py-1.5 transition ${mode === m ? 'bg-white font-medium shadow-sm dark:bg-slate-700' : 'text-slate-500 dark:text-slate-400'}`}>
                  {m === 'login' ? t('signIn') : t('createAccount')}
                </button>
              ))}
            </div>

            <label className="block space-y-1 text-sm">
              <span className="text-slate-600 dark:text-slate-300">{t('username')}</span>
              <input className={inputClass} value={form.username} onChange={update('username')} autoComplete="username" required />
            </label>
            {mode === 'register' && (
              <label className="block space-y-1 text-sm">
                <span className="text-slate-600 dark:text-slate-300">{t('fullName')}</span>
                <input className={inputClass} value={form.display_name} onChange={update('display_name')} required />
              </label>
            )}
            <label className="block space-y-1 text-sm">
              <span className="text-slate-600 dark:text-slate-300">{t('password')}</span>
              <input type="password" className={inputClass} value={form.password} onChange={update('password')}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required minLength={mode === 'register' ? 6 : 1} />
            </label>

            {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">{error}</p>}

            <button disabled={busy} className={`${primaryButtonClass} w-full`}>
              {busy ? t('wait') : mode === 'login' ? t('signIn') : t('createAccount')}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
