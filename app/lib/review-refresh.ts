'use client'

import { useEffect, useEffectEvent } from 'react'

const reviewChanged = 'uhl-review-changed'

export function notifyReviewChange() {
  window.dispatchEvent(new Event(reviewChanged))
  if (typeof BroadcastChannel !== 'undefined') {
    const channel = new BroadcastChannel(reviewChanged)
    channel.postMessage(null)
    channel.close()
  }
}

export function useReviewRefresh(refresh: () => void) {
  const onRefresh = useEffectEvent(refresh)
  useEffect(() => {
    const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(reviewChanged) : null
    let pending: ReturnType<typeof setTimeout> | undefined
    function update() {
      if (document.visibilityState !== 'visible') return
      clearTimeout(pending)
      pending = setTimeout(() => onRefresh(), 100)
    }
    function restored(event: PageTransitionEvent) {
      if (event.persisted) update()
    }
    channel?.addEventListener('message', update)
    window.addEventListener(reviewChanged, update)
    window.addEventListener('pageshow', restored)
    document.addEventListener('visibilitychange', update)
    return () => {
      clearTimeout(pending)
      channel?.close()
      window.removeEventListener(reviewChanged, update)
      window.removeEventListener('pageshow', restored)
      document.removeEventListener('visibilitychange', update)
    }
  }, [])
}
