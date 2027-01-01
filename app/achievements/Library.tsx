'use client'
import { useEffect, useState } from 'react'
import dynamic from 'next/dynamic'
import { supabase } from '../lib/supabase'
import { categories, copy } from './copy'
import { line, owned, type Award, type Owned } from './api'
import { awardDesign } from './endurance'
import { familyName, familyLabels, groupAwards, localizedAward } from './families'
import { collectionLabels } from './collectionLabels'
import AchievementDetail, { Emblem } from './AchievementDetail'
import { publicProfilePreview } from './profilePreview'
import css from './ui.module.css'
const Studio = dynamic(() => import('./Studio'), { ssr: false })
export default function Library({
  lang,
  profile = null,
  library = false,
  refresh = 0,
}: {
  lang: string
  profile?: number | null
  library?: boolean
  refresh?: number
}) {
  const t = copy(lang)
  const [items, set] = useState<Award[]>()
  const [failed, fail] = useState(false)
  const [search, query] = useState('')
  const [category, filter] = useState('')
  const [detail, show] = useState<Award>()
  const [draft, share] = useState<Owned>()
  const [error, warn] = useState(false)
  const [full, expand] = useState(false)
  const [allEarned, setAllEarned] = useState(false)
  const compact = !!profile && (!library || !full)
  const earned = items?.flatMap((a) => a.awards.map((w) => ({ ...a, awards: [w] }))) ?? []
  const summary = profile && !library ? publicProfilePreview(earned) : earned.slice(0, 4)
  const preview = (allEarned || full) ? [...summary, ...earned.filter(entry => !summary.includes(entry))] : summary
  const [viewer, setViewer] = useState<string>()
  const [ownId, setOwnId] = useState<number | null>(null)
  // Public profiles render on the server, but the active session lives in the browser.
  useEffect(() => {
    if (!profile || library) return
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_, session) => {
      setViewer(session?.user.id)
    })
    return () => subscription.unsubscribe()
  }, [profile, library])
  useEffect(() => {
    setOwnId(null)
    if (!profile || library || !viewer) return
    let current = true
    void supabase.from('hikers').select('id').eq('id', profile)
      .eq('claimed_by_user_id', viewer).maybeSingle().then(({ data }) => {
        if (current) setOwnId(data?.id ?? null)
      })
    return () => { current = false }
  }, [profile, library, viewer])
  const labels = collectionLabels(lang)
  const families = familyLabels(lang)
  const number = new Intl.NumberFormat(lang)
  useEffect(() => {
    let alive = true
    async function load() {
      const { data, error } = await supabase.rpc('uhl_achievements', { lang, profile, library })
      if (alive) {
        fail(!!error)
        set(
          error
            ? []
            : (data ?? [])
                .filter(
                  (entry: Award) =>
                    (categories.includes(entry.category) &&
                      !!entry.family?.key &&
                      !!entry.family.title &&
                      !!entry.emblem) ||
                    (['endurance', 'mountaineering', 'performance', 'annual', 'dedication', 'exploration', 'versatility', 'legends'].includes(entry.category) && !!awardDesign(entry.code)) ||
                    (entry.category === 'championship' &&
                      ['silver', 'gold', 'platinum', 'skyscraper'].includes(String(entry.competition)) &&
                      entry.code === 'champion-' + entry.competition),
                )
                .map((a: Award) => localizedAward(a, lang)),
        )
      }
    }
    void load()
    return () => {
      alive = false
    }
  }, [lang, profile, library, refresh])
  if (!items?.length && profile) return null
  const visible = compact
    ? preview
    : items?.filter(
        (a) =>
          (!category || a.category === category) &&
          [
            a.text.title,
            familyName(a, families),
            a.text.description,
            a.text.requirements,
            a.text.requirements.replace(/[.,’\s]/g, ''),
            t.names[categories.indexOf(a.category)],
          ]
            .join(' ')
            .toLocaleLowerCase(lang)
            .includes(search.trim().toLocaleLowerCase(lang)),
      )
  const pct = (n: number) =>
    new Intl.NumberFormat(lang, { style: 'percent', maximumFractionDigits: 2 }).format(n)
  const notices = items?.filter((a) => a.awards.some((w) => w.unread)) ?? []
  async function ack(a: Award, season: number, studio: boolean) {
    try {
      warn(false)
      const result = await owned(a.code, season, lang, true)
      if (studio) share(result)
      set((prev) =>
        prev?.map((x) =>
          x.code !== a.code
            ? x
            : { ...x, awards: x.awards.map((y) => (y.season === season ? { ...y, unread: false } : y)) },
        ),
      )
    } catch {
      warn(true)
    }
  }
  function card(a: Award, common: string) {
    const result = (w: Award['awards'][number]) => (
      <div key={w.season}>
        <b>✓ {line(w, lang)}</b>
        {library && w.unread && (
          <button className={css.button} aria-label={t.fresh + ' ✓'} onClick={() => ack(a, w.season, false)}>
            ✓
          </button>
        )}
        {library && (
          <button className={css.button} onClick={() => ack(a, w.season, true)}>
            {t.share}
          </button>
        )}
      </div>
    )
    const image = (
      <Emblem
        key={a.code + a.awards[0]?.season}
        award={a}
        season={profile ? (a.awards[0]?.season ?? 0) : 0}
        locked={library && !a.awards.length}
      />
    )
    const trigger = (
      <button
        type="button"
        className={css.inspect}
        aria-haspopup="dialog"
        aria-label={[a.text.title, compact && line(a.awards[0], lang)].filter(Boolean).join(' · ')}
        onClick={() => show(a)}
      >
        {image}
      </button>
    )
    if (compact) return <div key={a.code + ':' + a.awards[0].season}>{trigger}</div>
    return (
      <article
        key={a.code}
        onClick={(event) => {
          if (!(event.target as Element).closest('button,summary') && !window.getSelection()?.toString())
            show(a)
        }}
      >
        {trigger}
        <strong>{a.text.title}</strong>
        {!common && <p>{a.text.description}</p>}
        <p>{a.text.requirements}</p>
        {a.rarity != null && (
          <p>
            {labels.rare} · {a.rarity}/5
          </p>
        )}
        {a.progress != null && (
          <div>
            <progress aria-label={a.text.title} max={1} value={a.progress} /> {pct(a.progress)}
          </div>
        )}
        {a.awards[0] && result(a.awards[0])}
        {a.awards.length > 1 && (
          <details className={css.seasons}>
            <summary>
              {labels.all} · {number.format(a.awards.length)}
            </summary>
            {a.awards.slice(1).map(result)}
          </details>
        )}
      </article>
    )
  }
  return (
    <section className={profile ? css.library + ' ' + css.integrated : css.library}>
      {!profile && <small>ULTIMATE HIKING LEAGUE</small>}
      {profile ? (
        <div className={css.heading}>
          <h2>
            {t.title} · {earned.length.toLocaleString(lang)}
          </h2>
          {compact && !full && earned.length > summary.length && (
            <button type="button" aria-expanded={allEarned} onClick={() => setAllEarned(!allEarned)}>
              {allEarned ? labels.less : labels.all}
            </button>
          )}
          {(library || ownId === profile) && (
            <button
              type="button"
              aria-expanded={full}
              onClick={() => {
                expand(!full)
                show(undefined)
              }}
            >
              {lang === 'de' ? 'Achievements' : t.title}
            </button>
          )}
        </div>
      ) : (
        <h1>{t.title}</h1>
      )}
      {library && notices.length > 0 && (
        <p role="status">
          {t.fresh} · {notices.length.toLocaleString(lang)}
        </p>
      )}
      {!compact && (
        <>
          <div className={css.filters}>
            <input
              type="search"
              value={search}
              aria-label={t.search}
              placeholder={t.search}
              onChange={(e) => query(e.target.value)}
            />
            <select aria-label={t.category} value={category} onChange={(e) => filter(e.target.value)}>
              <option value="">{t.category}</option>
              {categories.map(
                (c, i) =>
                  items?.some((item) => item.category === c) && (
                    <option key={c} value={c}>
                      {t.names[i]}
                    </option>
                  ),
              )}
            </select>
          </div>
        </>
      )}
      {failed || error ? (
        <p role="alert">
          ⚠ {t.title} · <button onClick={() => location.reload()}>↻</button>
        </p>
      ) : null}
      {!visible?.length && <p role="status">{items ? '0 / ' + items.length : '…'}</p>}
      {compact ? (
        <div className={css.profile}>{preview.map((a) => card(a, ''))}</div>
      ) : (
        groupAwards(items ?? [], visible ?? []).map(({ category: key, groups }) => (
          <details className={css.category} open key={key + ':' + category + ':' + search}>
            <summary>{t.names[categories.indexOf(key)]}</summary>
            {groups.map(({ key: id, entries, common, count, earned }) => (
              <div className={css.family} key={id}>
                <div className={css.familyTitle}>
                  <h3>
                    {familyName(entries[0], families) ?? id} <span>· {number.format(count)}</span>
                  </h3>
                  {library && (
                    <div className={css.total}>
                      {families.earned}{' '}
                      <b>
                        {number.format(earned)} / {number.format(count)}
                      </b>
                      <progress
                        max={count}
                        value={earned}
                        aria-label={families.earned + ' · ' + (familyName(entries[0], families) ?? id)}
                      />
                    </div>
                  )}
                </div>
                {common && <p>{common}</p>}
                <div className={css.grid}>{entries.map((a) => card(a, common))}</div>
              </div>
            ))}
          </details>
        ))
      )}
      {detail && (
        <AchievementDetail
          award={detail}
          lang={lang}
          close={() => show(undefined)}
          onShare={library ? (season) => void ack(detail, season, true) : undefined}
        />
      )}
      {draft && <Studio lang={lang} award={draft} close={() => share(undefined)} />}
    </section>
  )
}
