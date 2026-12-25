'use client'

import type { ComponentProps } from 'react'
import Link from '@/i18n/prototype/LocalizedLink'

// Prefer the existing history entry and Next's router cache only for a known
// return to this exact list. Direct links retain their normal destination.
export default function BackToEvents(props: ComponentProps<typeof Link>) {
  return (
    <Link
      {...props}
      prefetch={false}
      onClick={(event) => {
        if (
          event.defaultPrevented ||
          event.button !== 0 ||
          event.ctrlKey ||
          event.metaKey ||
          event.shiftKey ||
          event.altKey
        )
          return
        const nav = (
          window as Window & {
            navigation?: { currentEntry?: { index: number }; entries(): { url?: string }[] }
          }
        ).navigation
        const previous = nav?.currentEntry && nav.entries()[nav.currentEntry.index - 1]?.url
        if (!previous) return
        const url = new URL(previous)
        if (url.origin === location.origin && url.pathname === event.currentTarget.pathname) {
          event.preventDefault()
          window.history.back()
        }
      }}
    />
  )
}
