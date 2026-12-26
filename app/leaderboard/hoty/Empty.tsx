import { getNow } from 'next-intl/server'
import Link from '@/i18n/prototype/LocalizedLink'
import { nextSeasonStart } from '../../lib/season'
import { guide } from './guide'
import { labels } from './labels'
import { firstYear } from './data'
import Countdown from './Countdown'
import Figures from './Figures'
import s from './hoty.module.css'

export default async function Empty({
  locale,
  year,
  current,
  compact = false,
}: {
  locale: string
  year: number
  current: number
  compact?: boolean
}) {
  const g = guide(locale),
    t = labels(locale)
  const before = current < firstYear
  if (year < current) return <p className={s.empty}>{t.empty}</p>
  return (
    <div className={s.invite}>
      <span className={s.seasonLabel}>
        {t.season} {year}
      </span>
      <h2>{before ? g.launch : g.motto}</h2>
      {before && (
        <>
          <p>{g.motto}</p>
          <Countdown
            target={nextSeasonStart(firstYear - 1)}
            initial={(await getNow()).getTime()}
            units={[g.day, g.hour, g.minute, g.second]}
          />
          <time dateTime="2027-01-01T00:00:00+01:00">{g.starts}</time>
        </>
      )}
      <Figures locale={locale} />
      <p>{before ? g.invitation : g.motivate}</p>
      <div className={s.cta}>
        {!compact && (
          <Link className={s.primary} href="/leaderboard/hoty/info">
            {g.how}
          </Link>
        )}
        <Link className={s.secondary} href="/events">
          {g.explore}
        </Link>
      </div>
    </div>
  )
}
