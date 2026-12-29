import { getMessages } from 'next-intl/server'
import Unit from './Unit'
import Link from '@/i18n/prototype/LocalizedLink'
import { ChevronDown, Trophy } from 'lucide-react'
import { getSeasonYear } from '../../lib/season'
import { underReview } from '../../lib/season-review'
import { firstYear, formatter, standings } from './data'
import s from './hoty.module.css'

export default async function HotyProfile({
  id,
  locale,
  requested,
}: {
  id: number
  locale: string
  requested?: string
}) {
  const current = getSeasonYear()
  if (current < firstYear) return null
  const y = Number(requested)
  const year = Number.isInteger(y) && y >= firstYear && y <= current ? y : current
  const rows = await standings(year, id)
  const { hotyGuide: g, hoty: t } = await getMessages()
  const a = rows?.[0],
    fmt = formatter(locale)
  const date = new Intl.DateTimeFormat(locale, { day: '2-digit', month: 'short', timeZone: 'UTC' })
  return (
    <section id="hoty" className={s.profile}>
      <div className={s.top}>
        <div>
          <span className={s.eyebrow}>
            <Trophy size={16} /> HOTY · {year}
            {year < current ? ' · ' + ((await underReview(year)) ? g.provisional : g.closed) : ''}
          </span>
        </div>
        <Link className={s.secondary} href={'/leaderboard/hoty?year=' + year}>
          {t.ranking}
        </Link>
      </div>
      {!a ? (
        <p>{rows ? t.empty : t.error}</p>
      ) : (
        <details>
          <summary>
            <span className="sr-only">{t.details}</span>
            <span>
              <small>{t.rank}</small> #{a.rank}
            </span>
            <span>
              <small>{t.points}</small>
              {fmt(a.points)}
              <Unit points={t.points} unit={g.unit} />
            </span>
            <span>
              <small>{t.count}</small>
              {a.count}/12
            </span>
            <ChevronDown size={18} />
          </summary>
          {a.events?.map((e) => (
            <article key={e.id}>
              <div className={s.event}>
                <time dateTime={e.date}>{date.format(new Date(e.date))}</time>
                <strong>{e.title}</strong>
                <b>
                  {fmt(e.points)}
                  <Unit points={t.points} unit={g.unit} />
                </b>
              </div>
              <div className={s.split}>
                <span>
                  {t.distance}{' '}
                  <b>
                    {fmt(e.distance)}
                    <Unit points={t.points} unit={g.unit} />
                  </b>
                </span>
                <span>
                  {t.speed}{' '}
                  <b>
                    {fmt(e.speed)}
                    <Unit points={t.points} unit={g.unit} />
                  </b>
                </span>
                <span>
                  {t.ascent}{' '}
                  <b>
                    {fmt(e.ascent)}
                    <Unit points={t.points} unit={g.unit} />
                  </b>
                </span>
              </div>
            </article>
          ))}

          {a.count === 12 && a.events && (
            <p className={s.floor}>
              {t.minimum} · {fmt(a.events[11].points)}
              <Unit points={t.points} unit={g.unit} />
            </p>
          )}
        </details>
      )}
    </section>
  )
}
