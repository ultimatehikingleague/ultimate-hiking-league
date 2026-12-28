'use client'

import { useMessages } from 'next-intl'
import { useEffect, useState } from 'react'
import Link from '@/i18n/prototype/LocalizedLink'
import { supabase } from '@/app/lib/supabase'

export default function GuestReviewInvite() {
  const { guestInvite: message, register: action } = useMessages().reviews
  const [guest, setGuest] = useState(false)


  useEffect(() => {
    // INITIAL_SESSION covers the first read; later events cover login and logout.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => setGuest(!session))
    return () => subscription.unsubscribe()
  }, [])

  if (!guest) return null
  return <p className="text-sm text-stone-400">
    {message}{' '}<Link href="/login?mode=register" className="uhl-action ms-2">{action}</Link>
  </p>
}
