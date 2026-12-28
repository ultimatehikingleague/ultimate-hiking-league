'use client'

import { useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import Link from '@/i18n/prototype/LocalizedLink'
import { supabase } from '../lib/supabase'
import { trackRegistrationCtaClick } from './GoogleAnalyticsLoader'

export default function HomeRegistrationCta() {
  const t = useTranslations('ui')
  const [isSignedOut, setIsSignedOut] = useState(false)

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setIsSignedOut(!session)
    })

    return () => subscription.unsubscribe()
  }, [])

  if (!isSignedOut) return null

  return (
    <Link
      href="/login?mode=register"
      className="mt-4 inline-flex min-h-13 max-w-full items-center justify-center rounded-xl uhl-action uhl-primary sm:px-7"
      onClick={trackRegistrationCtaClick}
    >
      <span>{t('homeJoin')}</span>
    </Link>
  )
}
