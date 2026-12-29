'use client'
import { useEffect, useState, useRef } from 'react'
import dynamic from 'next/dynamic'
import { supabase } from '../lib/supabase'
import { categories, copy } from './copy'
import { line, owned, type Award, type Owned } from './api'
import { badgeUrl, endurance } from './endurance'
import { artwork } from './render'
import { collectionLabels } from './collectionLabels'
import css from './ui.module.css'
function Emblem({award,season,locked}:{award:Award;season:number;locked:boolean}) {
  const [src,set]=useState(award.emblem)
  useEffect(()=>{
    let active=true
    const base=award.competition && season ? artwork(award.emblem,season):award.emblem
    set(base)
    if(endurance(award.code)?.year && season && season!==2026) {
      badgeUrl(award.code,base,season).then(url=>{if(active)set(url)}).catch(()=>{if(active)set(base.replace('/badge.webp','/undated.webp'))})
    }
    return ()=>{active=false}
  },[award.code,award.competition,award.emblem,season])
  return <img loading="lazy" src={src} alt={award.text.title} className={locked?css.locked:undefined}/>
}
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
  const [open, show] = useState('')
  const exitTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const [active, hover] = useState('')
  const [draft, share] = useState<Owned>()
  const [error, warn] = useState(false)
  const [full, expand] = useState(false)
  const compact = !!profile && (!library || !full)
  const earned = items?.flatMap((a) => a.awards.map((w) => ({ ...a, awards: [w] }))) ?? []
  const preview = full ? earned : earned.slice(0, 4)
  const labels = collectionLabels(lang)
  useEffect(() => {
    let alive = true
    async function load() {
      const { data, error } = await supabase.rpc('uhl_achievements', { lang, profile, library })
      if (alive) {
        fail(!!error)
        set(
          error
            ? []
            : (data ?? []).filter(
                (entry: Award) =>
                  (entry.category === 'endurance' && !!endurance(entry.code)) || entry.category === 'championship' &&
                  ['silver', 'gold', 'platinum', 'skyscraper'].includes(String(entry.competition)) &&
                  entry.code === 'champion-' + entry.competition,
              ),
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
          [a.text.title, a.text.description, a.text.requirements, t.names[categories.indexOf(a.category)]]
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
  return (
    <section className={profile ? css.library + ' ' + css.integrated : css.library}>
      {!profile && <small>ULTIMATE HIKING LEAGUE</small>}
      {profile ? (
        <div className={css.heading}>
          <h2>
            {t.title} · {earned.length.toLocaleString(lang)}
          </h2>
          {(library || earned.length > 4) && (
            <button
              type="button"
              aria-expanded={full}
              onClick={() => {
                expand(!full)
                show('')
                hover('')
              }}
            >
              {full ? labels.less : labels.all} {full ? '−' : '+'}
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
      <div className={compact ? css.profile : css.grid}>
        {visible?.map((a) => {
          const name = t.names[categories.indexOf(a.category)]
          const description = (
            <>
              <strong>{a.text.title}</strong>
              <p>{a.text.description}</p>
              <p>{a.text.requirements}</p>
            </>
          )
          const image = <Emblem award={a} season={profile ? (a.awards[0]?.season ?? 0):0} locked={library && !a.awards.length}/>
          if (compact)
            return a.awards.map((w) => {
              const id = a.code + ':' + w.season
              const expanded = (active || open) === id
              return (
                <div
                  key={id}
                  onMouseEnter={() => {
                    clearTimeout(exitTimer.current)
                    hover(id)
                  }}
                  onMouseLeave={() => {
                    clearTimeout(exitTimer.current)
                    exitTimer.current = setTimeout(() => hover(''), 300)
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      show('')
                      hover('')
                    }
                  }}
                >
                  <button
                    aria-expanded={expanded}
                    aria-label={a.text.title + ' ' + line(w, lang)}
                    onClick={() => {
                      hover('')
                      show(open === id ? '' : id)
                    }}
                    onFocus={() => hover(id)}
                    onBlur={(e) => {
                      if (e.currentTarget.parentElement?.contains(e.relatedTarget)) return
                      hover('')
                      show('')
                    }}
                  >
                    {image}
                  </button>
                  {expanded && (
                    <div className={css.pop} onMouseDown={(e) => e.preventDefault()}>
                      <strong>{a.text.title}</strong>
                      <b style={{ display: 'block' }}>{line(w, lang)}</b>
                      {library && (
                        <button
                          type="button"
                          className={css.button}
                          onClick={() => {
                            show('')
                            hover('')
                            void ack(a, w.season, true)
                          }}
                        >
                          {t.share}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )
            })
          return (
            <article key={a.code}>
              {image}
              <small>{name}{endurance(a.code) ? ' · '+['','I','II','III','IV','V'][a.difficulty]:''}</small>
              {description}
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
              {a.awards.map((w) => (
                <div key={w.season}>
                  <b>✓ {line(w, lang)}</b>
                  {library && w.unread && (
                    <button
                      className={css.button}
                      aria-label={t.fresh + ' ✓'}
                      onClick={() => ack(a, w.season, false)}
                    >
                      ✓
                    </button>
                  )}
                  {library && (
                    <button className={css.button} onClick={() => ack(a, w.season, true)}>
                      {t.share}
                    </button>
                  )}
                </div>
              ))}
            </article>
          )
        })}
      </div>
      {draft && <Studio lang={lang} award={draft} close={() => share(undefined)} />}
    </section>
  )
}
