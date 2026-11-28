'use client'

import { useRouter } from 'next/navigation'
import { useReviewRefresh } from '@/app/lib/review-refresh'

export default function ReviewRefresh() {
  const router = useRouter()
  useReviewRefresh(() => router.refresh())
  return null
}
