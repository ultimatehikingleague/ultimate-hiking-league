'use client'

import { House } from 'lucide-react'
import { useTranslations } from 'next-intl'
import Link from '@/i18n/prototype/LocalizedLink'

export default function BackToHomeButton() {
  const t = useTranslations('ui')
  return (
    <Link href="/" className="uhl-action">
      <House size={16} aria-hidden />
      {t('home')}
    </Link>
  )
}
