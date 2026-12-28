import { useTranslations } from 'next-intl'
import { Star } from 'lucide-react'
import s from './Ratings.module.css'

export function Stars({ score }: { score: number }) {
  return (
    <span aria-hidden className={s.stars}>
      {[0, 1, 2, 3, 4].map((index) => (
        <span key={index}>
          <Star strokeWidth={1.5} />
          <span style={{ width: Math.min(1, Math.max(0, score - index)) * 100 + '%' }}>
            <Star fill="currentColor" strokeWidth={1.5} />
          </span>
        </span>
      ))}
    </span>
  )
}

export default function Rating({ score, locale, count }: { score: number; locale: string; count?: number }) {
  const t = useTranslations('reviews')
  const value = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(score)
  return (
    <span className={s.rating}>
      <span className={s.value}>
        <span className="sr-only">{t('score')} </span>
        {value}
        <small>/5</small>
      </span>
      <Stars score={score} />
      {count !== undefined && <span className={s.count}>{t('quantity', { count })}</span>}
    </span>
  )
}
