import Unit from './Unit'
import Banner from './Banner'
import Empty from './Empty'
import { guide } from './guide'
import { getLocale } from 'next-intl/server'
import { notFound } from 'next/navigation'
import Link from '@/i18n/prototype/LocalizedLink'
import { getSeasonYear, underReview } from '../../lib/season'
import { countryToFlag } from '../../lib/country'
import SeasonRefresh from '../../components/SeasonRefresh'
import { firstYear, formatter, standings } from './data'
import { labels } from './labels'
import s from './hoty.module.css'

export const dynamic = 'force-dynamic'
export default async function HotyPage({ searchParams }: { searchParams: Promise<{ year?: string }> }) {
  const current = getSeasonYear()
  const { year: requested } = await searchParams
  const year = requested === undefined ? Math.max(current, firstYear) : Number(requested)
  if (!Number.isInteger(year) || year < firstYear || year > Math.max(firstYear, current)) notFound()
  const [locale, rows] = await Promise.all([getLocale(), standings(year)])
  const t = labels(locale),
    fmt = formatter(locale)
  const g = guide(locale)
  return (
    <section className={s.page}>
      <SeasonRefresh />
      <div className={s.wrap}>
        <Link className={s.back} href="/leaderboard">
          {g.backList}
        </Link>
        <Banner year={year} />
        <div className={s.actions}>
          {current >= firstYear && (
            <nav className={s.seasons} aria-label={t.season}>
              <span>{t.season}</span>
              {Array.from({ length: current - firstYear + 1 }, (_, i) => current - i).map((y) => (
                <Link
                  aria-current={year === y ? 'page' : undefined}
                  href={'/leaderboard/hoty?year=' + y}
                  key={y}
                >
                  {y}
                </Link>
              ))}
            </nav>
          )}
          {(rows === null || rows.length > 0 || year < current) && (
            <Link className={s.primary} href="/leaderboard/hoty/info">
              {g.how}
            </Link>
          )}
        </div>
        {year < current && <p className={s.eyebrow}>{underReview(year) ? g.provisional : g.closed}</p>}
        {!rows?.length ? (
          rows ? (
            <Empty locale={locale} year={year} current={current} />
          ) : (
            <p className={s.empty}>{t.error}</p>
          )
        ) : (
          <table className={s.list} aria-label={'HOTY ' + year}>
            <thead>
              <tr>
                <th>{t.rank}</th>
                <th>Hiker</th>
                <th>{t.count}</th>
                <th>{t.points}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((a) => (
                <tr key={a.id} data-rank={a.rank}>
                  <td>
                    <b>{a.rank}</b>
                  </td>
                  <td>
                    <Link prefetch={false} href={'/' + a.id + (year === current ? '' : '?hoty=' + year)}>
                      <span>{countryToFlag(a.country)}</span>
                      <bdi>{a.name || 'Hiker ' + a.id}</bdi>
                    </Link>
                  </td>
                  <td>
                    {a.count}
                    <span>/12</span>
                  </td>
                  <td>
                    {fmt(a.points)}
                    <Unit locale={locale} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  )
}
