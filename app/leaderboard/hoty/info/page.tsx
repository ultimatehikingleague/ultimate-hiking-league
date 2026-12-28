import { getLocale, getMessages } from 'next-intl/server'
import Banner from '../Banner'
import Figures from '../Figures'
import { getSeasonYear } from '../../../lib/season'
import { firstYear } from '../data'
import Unit from '../Unit'
import Link from '@/i18n/prototype/LocalizedLink'
import { supabase } from '../../../lib/supabase'
import { formatter } from '../data'
import Calculator from './Calculator'
import base from '../hoty.module.css'
import s from './info.module.css'
export const dynamic = 'force-dynamic'
export default async function Info() {
  const [locale, { hotyGuide: g, hoty: t }] = await Promise.all([getLocale(), getMessages()])
  const fmt = formatter(locale)
  const { data } = await supabase.rpc('uhl_hoty_rules')
  const curves = data as [number[], number[]][] | null
  const categories = [t.distance, t.speed, t.ascent]
  const units = ['km', 'km/h', 'm']
  return (
    <section className={base.page}>
      <div className={base.wrap}>
        <Link className={base.back} href="/leaderboard/hoty">
          {g.backRanking}
        </Link>
        <Banner year={Math.max(firstYear, getSeasonYear())} />
        <header className={s.intro}>
          <h2>{g.how}</h2>
          <p>{g.intro}</p>
          <a className={base.primary} href="#calculator">
            {g.calc}
          </a>
        </header>
        <Figures locale={locale} />
        <div className={s.cards}>
          <article>
            <h2>Hiker of the Year</h2>
            <p>{g.eligibility}</p>
          </article>
          <article>
            <h2>{g.best}</h2>
            <p>{g.twelve}</p>
          </article>
        </div>
        <h2 className={s.heading} id="calculator">
          {g.calc}
        </h2>
        <Calculator seasonLimit={Number(1200).toLocaleString(locale)} locale={locale} g={g} t={t} />
        <h2 className={s.heading}>{g.examples}</h2>
        <div className={s.cards}>
          <article>
            <b>25 km · 5 km/h · 250 m</b>
            <p>
              {fmt(22.5)} + 17 + 5 ={' '}
              <b>
                {fmt(44.5)} {t.points}
              </b>
            </p>
          </article>
          <article>
            <b>100 km · 6 km/h · {Number(2000).toLocaleString(locale)} m</b>
            <p>
              46 + 22 + 22 = <b>90 {t.points}</b>
            </p>
          </article>
        </div>
        <h2 className={s.heading}>{g.tables}</h2>
        <p>{g.rounding}</p>
        <p>{g.linear}</p>
        <div className={base.curves}>
          {curves?.map(([values, points], i) => (
            <table key={i}>
              <caption>{categories[i]}</caption>
              <thead>
                <tr>
                  <th>{units[i]}</th>
                  <th>{t.points}</th>
                </tr>
              </thead>
              <tbody>
                {values.map((v, j) => (
                  <tr key={v}>
                    <td>{v.toLocaleString(locale)}</td>
                    <td>
                      {points[j]}
                      <Unit points={t.points} unit={g.unit} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )) ?? t.error}
        </div>
        <h2 className={s.heading}>{g.finish}</h2>
        <p>{g.cutoff}</p>
        <p>{g.late}</p>
        <p>{g.end}</p>
        <Link className={base.back} href="/leaderboard/hoty">
          {g.backRanking}
        </Link>
      </div>
    </section>
  )
}
