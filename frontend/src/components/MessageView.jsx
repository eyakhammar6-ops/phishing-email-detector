import { useState } from 'react'
import {
  AlertTriangle, ArrowLeft, Bot, Eye, EyeOff, Flag, Inbox, Link2, Paperclip, Reply, ShieldCheck, Trash2,
} from 'lucide-react'
import { api } from '../api.js'
import { useT } from '../i18n.jsx'
import SafeHtml from './SafeHtml.jsx'
import RiskPanel from './RiskPanel.jsx'
import { Skeleton, buttonClass } from './ui.jsx'

export default function MessageView({ message, loading, onBack, onAction, onAskAi, onReply, notify }) {
  const { t } = useT()
  const [clickedLink, setClickedLink] = useState(null)
  const [revealHidden, setRevealHidden] = useState(false)
  const [drafting, setDrafting] = useState(false)

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 p-6">
        <Skeleton className="h-8 w-2/3" /><Skeleton className="h-4 w-1/3" /><Skeleton className="h-12 w-full" /><Skeleton className="h-48 w-full" />
      </div>
    )
  }
  if (!message) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center text-slate-400">
        <div className="flex h-20 w-20 items-center justify-center rounded-full bg-indigo-50 dark:bg-indigo-500/10">
          <ShieldCheck className="h-10 w-10 text-indigo-400" />
        </div>
        <p className="max-w-xs text-sm">{t('selectMessage')}</p>
        <p className="text-xs text-slate-300 dark:text-slate-600"><kbd className="rounded border border-slate-300 px-1 dark:border-slate-700">?</kbd> {t('shortcuts')}</p>
      </div>
    )
  }

  const m = message
  const isSent = m.folder === 'sent'

  async function run(path, options, successText) {
    try {
      const res = await api(path, options)
      if (successText) notify(successText)
      return res
    } catch (err) {
      notify(err.message, 'error')
      return undefined
    }
  }

  async function report(label) {
    const updated = await run(`/messages/${m.id}/report`, { method: 'POST', body: { label } },
      label === 'safe' ? t('markedSafe') : t('reportedAs', { label }))
    if (updated) onAction(updated)
  }

  async function remove() {
    const res = await run(`/messages/${m.id}`, { method: 'DELETE' }, m.folder === 'trash' ? t('deletedForever') : t('movedTrash'))
    if (res) onAction(null)
  }

  async function restore() {
    const updated = await run(`/messages/${m.id}/move`, { method: 'POST', body: { folder: 'inbox' } }, t('movedInbox'))
    if (updated) onAction(updated)
  }

  async function draftReply() {
    setDrafting(true)
    const res = await run(`/chat/draft-reply/${m.id}`, { method: 'POST', body: { instructions: '' } })
    setDrafting(false)
    if (!res) return
    if (res.refused) { notify(res.reply, 'error'); return }
    onReply({ to: res.to, subject: res.subject, body: res.body, warning: res.warning })
  }

  return (
    <article className="pg-fade-up mx-auto max-w-4xl p-4 sm:p-6">
      <div className="flex flex-wrap items-center gap-2">
        {onBack && (
          <button className={buttonClass} onClick={onBack}><ArrowLeft className="h-4 w-4" /> {t('back')}</button>
        )}
        {!isSent && (
          <>
            <button className={`${buttonClass} border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-300 dark:hover:bg-indigo-500/20`}
              onClick={() => onAskAi('explain', m)} title="E">
              <Bot className="h-4 w-4" /> {t('explainAI')}
            </button>
            <button className={buttonClass} onClick={draftReply} disabled={drafting}>
              <Reply className="h-4 w-4" /> {drafting ? t('drafting') : t('replyDraft')}
            </button>
            {m.folder !== 'suspicious' && (
              <button className={buttonClass} onClick={() => report('phishing')}><Flag className="h-4 w-4 text-red-600" /> {t('reportPhishing')}</button>
            )}
            {m.folder !== 'inbox' && m.folder !== 'trash' && (
              <button className={buttonClass} onClick={() => report('safe')}><ShieldCheck className="h-4 w-4 text-emerald-600" /> {t('notDangerous')}</button>
            )}
          </>
        )}
        {m.folder === 'trash' && <button className={buttonClass} onClick={restore}><Inbox className="h-4 w-4" /> {t('restore')}</button>}
        <button className={buttonClass} onClick={remove}><Trash2 className="h-4 w-4" /> {m.folder === 'trash' ? t('deleteForever') : t('delete')}</button>
      </div>

      <h1 className="mt-5 text-xl font-semibold sm:text-2xl">{m.subject || t('noSubject')}</h1>
      <div className="mt-2 text-sm">
        <p className="flex flex-wrap items-center gap-x-2">
          <span className="font-medium">{m.from_name || m.from_address}</span>
          <span className="break-all text-slate-500 dark:text-slate-400">&lt;{m.from_address}&gt;</span>
          {m.is_external && (
            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-600 dark:bg-slate-800 dark:text-slate-300" title={t('externalTitle')}>
              {t('external')}
            </span>
          )}
        </p>
        <p className="break-all text-slate-500 dark:text-slate-400">{t('to')}: {m.to_address} · {new Date(m.created_at).toLocaleString()}</p>
        {m.reply_to && m.reply_to !== m.from_address && (
          <p className="mt-1 inline-flex items-center gap-1 text-amber-700 dark:text-amber-400">
            <AlertTriangle className="h-3.5 w-3.5" /> {t('repliesGoTo')}: {m.reply_to}
          </p>
        )}
      </div>

      {!isSent && <VerdictBanner message={m} />}

      {m.attachments?.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {m.attachments.map((a) => (
            <span key={a} className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-xs dark:bg-slate-800">
              <Paperclip className="h-3.5 w-3.5" /> {a}
            </span>
          ))}
        </div>
      )}

      {clickedLink && (
        <div className="pg-fade-up mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm dark:border-amber-500/30 dark:bg-amber-500/10">
          <p className="flex items-center gap-1.5 font-medium text-amber-800 dark:text-amber-300"><Link2 className="h-4 w-4" /> {t('linkNotOpened')}</p>
          <p className="mt-1 text-amber-900 dark:text-amber-200">{t('shownText')}: <span className="font-mono">{clickedLink.text || '-'}</span></p>
          <p className="break-all text-amber-900 dark:text-amber-200">{t('realDestination')}: <span className="font-mono">{clickedLink.href}</span></p>
          <button className="mt-1 text-xs text-amber-700 underline dark:text-amber-400" onClick={() => setClickedLink(null)}>{t('dismiss')}</button>
        </div>
      )}

      {m.analysis?.has_hidden_text && (
        <button onClick={() => setRevealHidden((v) => !v)} className="mt-4 inline-flex items-center gap-1.5 text-xs text-red-700 hover:underline dark:text-red-400">
          {revealHidden ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
          {revealHidden ? t('hideHidden') : t('revealHidden')}
        </button>
      )}

      {/* The e-mail itself always stays on a white "paper" so its own colors remain readable */}
      <div className="mt-4 rounded-xl border border-slate-200 bg-white p-4 text-slate-900 shadow-sm dark:border-slate-700">
        {m.body_html ? (
          <SafeHtml html={m.body_html} revealHidden={revealHidden} onLinkClick={(href, text) => setClickedLink({ href, text })} />
        ) : (
          <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed">{m.body_text}</pre>
        )}
      </div>

      {!isSent && (
        <div id="security-analysis" className="mt-6 scroll-mt-4 pb-16">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{t('securityAnalysis')}</h2>
          <RiskPanel message={m} />
        </div>
      )}
    </article>
  )
}

const BANNER = {
  safe: { cls: 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300', icon: ShieldCheck, key: 'bannerSafe' },
  suspicious: { cls: 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300', icon: AlertTriangle, key: 'bannerSuspicious' },
  dangerous: { cls: 'border-red-200 bg-red-50 text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300', icon: AlertTriangle, key: 'bannerDangerous' },
}

/** One-line warning above the email; the full analysis is below it. */
function VerdictBanner({ message }) {
  const { t } = useT()
  const b = BANNER[message.verdict] || BANNER.safe
  const Icon = b.icon
  const count = message.analysis?.findings?.length || 0
  return (
    <div className={`mt-4 flex items-center gap-2 rounded-xl border px-3 py-2.5 text-sm ${b.cls}`}>
      <Icon className="h-4 w-4 shrink-0" />
      <span className="flex-1 font-medium">{t(b.key)} <span className="font-normal opacity-75">({message.risk_score}/100)</span></span>
      {count > 0 && (
        <button className="shrink-0 text-xs underline"
          onClick={() => document.getElementById('security-analysis')?.scrollIntoView({ behavior: 'smooth' })}>
          {t('seeWhy', { n: count })}
        </button>
      )}
    </div>
  )
}
