'use client'

import { useLocale } from 'next-intl'
import { useEffect, useState } from 'react'
import { notificationLabels } from '../lib/notificationLabels'
import { supabase } from '../lib/supabase'

type Recipient = { profile_id: number; recipient_id: string; display_name: string; country: string | null }
type Pending = { id: string; display_name: string | null; subject: string; created_at: string; retractable: boolean }
type Draft = { recipient: Recipient; subject: string; body: string; request: string }

const input = 'mt-1 w-full rounded-xl border border-white/15 bg-black/20 px-3 py-2 text-stone-100'
const button = 'rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-sm font-medium hover:bg-white/10 disabled:opacity-50'

export default function MemberMessages() {
  const locale = useLocale()
  const t = notificationLabels(locale)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [matches, setMatches] = useState<Recipient[] | null>(null)
  const [recipient, setRecipient] = useState<Recipient | null>(null)
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [draft, setDraft] = useState<Draft | null>(null)
  const [pending, setPending] = useState<Pending[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<{ text: string; failure?: boolean } | null>(null)

  async function loadPending() {
    const { data, error } = await supabase.rpc('uhl_admin_pending_notifications')
    if (error) setFeedback({ text: t.error, failure: true })
    else setPending((data ?? []) as Pending[])
  }

  useEffect(() => {
    if (!open) return
    let cancelled = false
    async function refresh() {
      if (document.hidden) return
      const { data, error } = await supabase.rpc('uhl_admin_pending_notifications')
      if (!cancelled && !error) setPending((data ?? []) as Pending[])
    }
    void refresh()
    window.addEventListener('focus', refresh)
    const timer = window.setInterval(refresh, 60_000)
    return () => {
      cancelled = true
      window.removeEventListener('focus', refresh)
      window.clearInterval(timer)
    }
  }, [open])

  async function search() {
    setBusy(true)
    setFeedback(null)
    setRecipient(null)
    setMatches(null)
    const { data, error } = await supabase.rpc('uhl_admin_notification_recipients', { p_query: query })
    if (error) setFeedback({ text: t.error, failure: true })
    else setMatches((data ?? []) as Recipient[])
    setBusy(false)
  }

  async function send() {
    if (!draft || busy) return
    setBusy(true)
    setFeedback(null)
    const { data, error } = await supabase.rpc('uhl_admin_send_notification', {
      p_profile: draft.recipient.profile_id, p_recipient: draft.recipient.recipient_id, p_subject: draft.subject, p_body: draft.body, p_request: draft.request,
    })
    if (error || !data) setFeedback({ text: t.error, failure: true })
    else {
      setDraft(null)
      setSubject('')
      setBody('')
      setFeedback({ text: t.sent })
      await loadPending()
    }
    setBusy(false)
  }

  async function retract(id: string) {
    if (busy || !window.confirm(t.confirmRetract)) return
    setBusy(true)
    setFeedback(null)
    const { data, error } = await supabase.rpc('uhl_admin_retract_notification', { p_id: id })
    if (error || !data) setFeedback({ text: error ? t.error : t.unavailable, failure: true })
    await loadPending()
    setBusy(false)
  }

  return (
    <details className="mt-8 rounded-3xl border border-white/10 bg-white/[0.04] p-5 md:p-8"
      onToggle={event => setOpen(event.currentTarget.open)}>
      <summary className="cursor-pointer text-xl font-bold text-white">{t.admin}</summary>
      <div className="mt-5 grid gap-8 lg:grid-cols-2">
        <div className="min-w-0">
          <form onSubmit={event => { event.preventDefault(); void search() }} className="flex items-end gap-2">
            <label className="min-w-0 flex-1 text-sm">{t.search}
              <input className={input} value={query} minLength={2} maxLength={100} required disabled={busy || !!draft}
                onChange={event => { setQuery(event.target.value); setRecipient(null); setMatches(null) }} />
            </label>
            <button type="submit" className={button} disabled={busy || !!draft}>{t.find}</button>
          </form>
          {matches?.length === 0 && <p className="mt-3 text-sm text-stone-400">{t.noMatches}</p>}
          {!!matches?.length && <ul className="mt-3 space-y-2">
            {matches.map(match => <li key={match.profile_id}>
              <button type="button" className={button} disabled={busy || !!draft}
                aria-pressed={recipient?.profile_id === match.profile_id} onClick={() => setRecipient(match)}>
                {match.display_name} · {[match.country, '#' + match.profile_id].filter(Boolean).join(' · ')}
                <span className="mt-1 block text-xs text-stone-400">{t.unknownLanguage}</span>
              </button>
            </li>)}
          </ul>}
          {recipient && !draft && <form className="mt-4 space-y-3" onSubmit={event => {
            event.preventDefault()
            if (subject.trim() && body.trim()) setDraft({ recipient, subject, body, request: crypto.randomUUID() })
          }}>
            <label className="block text-sm">{t.subject}
              <input className={input} value={subject} maxLength={160} required onChange={event => setSubject(event.target.value)} />
            </label>
            <label className="block text-sm">{t.body}
              <textarea className={input} value={body} rows={5} maxLength={4000} required onChange={event => setBody(event.target.value)} />
            </label>
            <button type="submit" className={button} disabled={busy || !subject.trim() || !body.trim()}>{t.preview}</button>
          </form>}
          {draft && <section aria-label={t.preview} className="mt-4 rounded-2xl border border-white/15 bg-black/20 p-4">
            <p className="text-sm text-stone-400">{draft.recipient.display_name} · #{draft.recipient.profile_id}</p>
            <h2 className="mt-2 break-words font-bold">{draft.subject}</h2>
            <p className="mt-2 whitespace-pre-wrap break-words">{draft.body}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" className="rounded-xl bg-stone-100 px-4 py-2 text-sm font-semibold text-stone-950 disabled:opacity-50"
                onClick={() => void send()} disabled={busy}>{t.confirmSend}</button>
              <button type="button" className={button} onClick={() => setDraft(null)} disabled={busy}>{t.cancel}</button>
            </div>
          </section>}
          {feedback && <p className="mt-3 text-sm" role={feedback.failure ? 'alert' : 'status'}>{feedback.text}</p>}
        </div>
        <section className="min-w-0">
          <h2 className="font-semibold">{t.pending}</h2>
          {pending?.length === 0 && <p className="mt-3 text-sm text-stone-400">{t.noPending}</p>}
          <ul className="mt-3 space-y-2">
            {pending?.map(item => <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 p-3">
              <div className="min-w-0">
                <p className="break-words font-medium">{item.subject}</p>
                <p className="text-sm text-stone-400">{[item.display_name, new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short' }).format(new Date(item.created_at))].filter(Boolean).join(' · ')}</p>
              </div>
              {item.retractable && <button type="button" className={button} disabled={busy} onClick={() => void retract(item.id)}>{t.retract}</button>}
            </li>)}
          </ul>
        </section>
      </div>
    </details>
  )
}
