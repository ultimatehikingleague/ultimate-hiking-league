'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { usePathname } from 'next/navigation'
import { useLinkStatus } from 'next/link'
import Link from '@/i18n/prototype/LocalizedLink'

function Indicator() {
  return (
    <span
      data-event-pending=""
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-2 bottom-1 flex justify-center"
    >
      <span className="h-0.5 w-10 rounded-full bg-[#f7d598] shadow-[0_0_8px_#efb953] motion-safe:animate-pulse" />
    </span>
  )
}

function Pending() {
  return useLinkStatus().pending ? <Indicator /> : null
}

export default function EventEntry({ children, className }: { children: ReactNode; className?: string }) {
  const path = usePathname()
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    const reset = () => setBusy(false)
    window.addEventListener('pageshow', reset)
    return () => window.removeEventListener('pageshow', reset)
  }, [])
  const classes = 'relative active:brightness-125 ' + (className ?? 'inline-block pb-1')
  // Only the unprefixed homepage crosses root layouts. Avoid fetching RSC before the document.
  if (path === '/')
    return (
      <Link
        href="/events"
        prefetch={false}
        className={classes}
        aria-busy={busy}
        onNavigate={(event) => {
          event.preventDefault()
          setBusy(true)
          window.location.assign('/events')
        }}
      >
        {children}
        {busy && <Indicator />}
      </Link>
    )
  return (
    <Link href="/events" prefetch={false} className={classes}>
      {children}
      <Pending />
    </Link>
  )
}
