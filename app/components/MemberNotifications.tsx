'use client'

import { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import { useLocale } from 'next-intl'
import { invalidateOwnRankingProfile } from '../lib/own-ranking-profile'
import { supabase } from '../lib/supabase'
import { notificationLabels, type DecisionKind } from '../lib/notificationLabels'

type Message = {
  id: string
  kind: DecisionKind | 'manual'
  subject: string | null
  body: string | null
}

const legacyKeys = ['dismissedRejectedSubmissionNoticeIds', 'dismissedRejectedCorrectionNoticeIds']

function readLegacyIds(key: string) {
  try {
    const ids: unknown = JSON.parse(localStorage.getItem(key) ?? '[]')
    return Array.isArray(ids) ? [...new Set(ids.filter(id => Number.isSafeInteger(id) && id > 0))] as number[] : []
  } catch {
    return []
  }
}

async function importLegacyClosures() {
  const [submissions, corrections] = legacyKeys.map(readLegacyIds)
  if (!submissions.length && !corrections.length) return true
  const batches = Math.max(Math.ceil(submissions.length / 1000), Math.ceil(corrections.length / 1000))
  for (let batch = 0; batch < batches; batch++) {
    const { data, error } = await supabase.rpc('uhl_import_legacy_notification_closures', {
      p_submissions: submissions.slice(batch * 1000, (batch + 1) * 1000),
      p_corrections: corrections.slice(batch * 1000, (batch + 1) * 1000),
    })
    if (error || data !== true) return false
  }
  // Old keys were browser-wide. Retain them for another member of this
  // browser; Supabase checks ownership and repeated imports are harmless.
  return true
}

export default function MemberNotifications() {
  const labels = notificationLabels(useLocale())
  const [message, setMessage] = useState<Message | null>(null)
  const [canResume, setCanResume] = useState(false)
  const [closing, setClosing] = useState(false)
  const [closeFailed, setCloseFailed] = useState(false)
  const [visible, setVisible] = useState(true)
  const dialog = useRef<HTMLDialogElement>(null)
  const controller = useRef<{ refresh: (resume?: boolean) => Promise<void>; close: () => Promise<void> } | null>(null)

  useEffect(() => {
    let owner: string | undefined
    let lease = ''
    let generation = 0
    let busy = false
    let stopped = false
    let imported = false
    let closeInFlight = false
    let active: Message | null = null

    function identify(id: string | undefined) {
      if (id === owner) return
      owner = id
      generation++
      busy = false
      closeInFlight = false
      lease = id ? crypto.randomUUID() : ''
      active = null
      imported = false
      setMessage(null)
      setCanResume(false)
      setClosing(false)
      setCloseFailed(false)
    }

    async function refresh(resume = false) {
      if (!owner || busy || closeInFlight || document.hidden || stopped) return
      busy = true
      const version = generation
      const valid = () => !stopped && version === generation
      try {
        if (!imported) {
          const success = await importLegacyClosures()
          if (!valid() || !success) return
          imported = true
        }
        const { data, error } = await supabase.rpc('uhl_next_notification', { p_lease: lease, p_resume: resume })
        if (!valid() || error) return
        if (!data || data.resume === true) {
          active = null
          setMessage(null)
          setCanResume(data?.resume === true)
          setVisible(!document.hidden)
          return
        }
        const next = data as Message
        const seen = await supabase.rpc('uhl_notification_shown', { p_id: next.id, p_lease: lease })
        if (!valid() || seen.error || !seen.data) return
        if (active?.id !== next.id) {
          setCloseFailed(false)
          if (owner && (next.kind === 'claim_approved' || next.kind === 'claim_merged')) {
            invalidateOwnRankingProfile(owner, next.id)
          }
        }
        active = next
        setMessage(next)
        setCanResume(false)
        setVisible(!document.hidden)
      } finally {
        if (valid()) busy = false
      }
    }

    async function close() {
      if (!active || closeInFlight || stopped) return
      closeInFlight = true
      busy = false
      const version = ++generation
      const entry = active
      const token = lease
      setClosing(true)
      setCloseFailed(false)
      const { data, error } = await supabase.rpc('uhl_close_notification', { p_id: entry.id, p_lease: token })
      if (stopped || version !== generation) return
      closeInFlight = false
      setClosing(false)
      if (error || data !== true) {
        setCloseFailed(true)
        return
      }
      active = null
      setMessage(null)
      await refresh()
    }

    const onReturn = () => {
      if (document.hidden) setVisible(false)
      else void refresh()
    }
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      identify(session?.user.id)
      window.setTimeout(() => { void refresh() }, 0)
    })
    controller.current = { refresh, close }
    document.addEventListener('visibilitychange', onReturn)
    window.addEventListener('focus', onReturn)
    window.addEventListener('pageshow', onReturn)
    const interval = window.setInterval(onReturn, 60_000)
    return () => {
      stopped = true
      subscription.unsubscribe()
      document.removeEventListener('visibilitychange', onReturn)
      window.removeEventListener('focus', onReturn)
      window.removeEventListener('pageshow', onReturn)
      window.clearInterval(interval)
      controller.current = null
    }
  }, [])

  useEffect(() => {
    const element = dialog.current
    if (element && !element.open) element.showModal()
  }, [message?.id, visible])

  if (!message || !visible) {
    return canResume && visible ? (
      <button type="button" className="fixed bottom-4 right-4 z-40 rounded-xl border border-white/15 bg-stone-900 px-4 py-3 text-sm text-white shadow-xl"
        onClick={() => void controller.current?.refresh(true)}>{labels.resume}</button>
    ) : null
  }

  return (
    <dialog ref={dialog} aria-labelledby="uhl-message-title" aria-describedby={message.body ? 'uhl-message-body uhl-message-deletion' : 'uhl-message-deletion'}
      onCancel={event => event.preventDefault()}
      className="fixed inset-0 m-auto max-h-[85dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-3xl border border-white/15 bg-[#201e1c] p-5 text-stone-100 shadow-2xl backdrop:bg-black/70 sm:p-8">
      <header className="mb-5 flex items-center gap-3 border-b border-white/10 pb-4">
        <Image src="/ultimate-logo-transparent-weiss.png" alt="" width={44} height={44}
          className="h-11 w-11 shrink-0 object-contain" unoptimized />
        <div>
          <p className="font-semibold text-white">Ultimate Hiking League</p>
          <p className="text-xs text-stone-400">{labels.message}</p>
        </div>
      </header>
      <h2 className="break-words text-2xl font-bold" id="uhl-message-title">
        {message.kind === 'manual' ? message.subject : labels.decisions[message.kind]}
      </h2>
      {message.kind !== 'manual' && message.subject && <p className="mt-3 break-words text-stone-300">{message.subject}</p>}
      {message.body && <p id="uhl-message-body" className="mt-3 whitespace-pre-wrap break-words text-stone-200">{message.body}</p>}
      <p id="uhl-message-deletion" className="mt-4 text-sm text-stone-400">{labels.deletionHint}</p>
      {closeFailed && <p role="alert" className="mt-4 text-sm text-red-200">{labels.closeError}</p>}
      <button type="button" autoFocus disabled={closing} onClick={() => { if (!closing) void controller.current?.close() }}
        className="mt-6 w-full rounded-xl bg-stone-100 px-5 py-3 font-semibold text-stone-950 hover:bg-white disabled:opacity-60 sm:w-auto">
        {labels.close}
      </button>
    </dialog>
  )
}
