'use client'
import { useEffect, useState, useRef } from 'react'
import Image from 'next/image'
import { eventCountryCode } from '../event-duplicate-matching'
import Link from 'next/link'
import { Copy, FileUp, Search, MapPin, ImagePlus, ChevronLeft, ChevronRight, Check, Plus } from 'lucide-react'
import EventCard from '../../components/EventCard'
import { countryToFlag } from '../../lib/event-country'
import { EventDuplicateMatches } from '../EventDuplicateMatches'
import { downloadEventCsvTemplate } from './csv-template'
import {
  states,
  empty,
  parse,
  query,
  edit,
  review,
  save,
  photo,
  csv,
  type Row,
  type Draft,
  type Suggestion,
  type ImageItem,
  type ImportRow,
} from './model'
import s from './events.module.css'

function useLookup<T>(mode: string, params: unknown) {
  const key = JSON.stringify(params)
  const [result, set] = useState<{ key: string; data?: T; error?: string }>()
  useEffect(() => {
    if (key === 'null') return
    let active = true
    const timer = setTimeout(() => {
      query<T>(mode, JSON.parse(key))
        .then((data) => {
          if (active) set({ key, data })
        })
        .catch((e) => {
          if (active) set({ key, error: e.message })
        })
    }, 250)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [key, mode])
  return mode === 'list' || result?.key === key ? result : undefined
}
function Pages({ page, total, set }: { page: number; total: number; set: (p: number) => void }) {
  return (
    <div className={s.line}>
      <button aria-label="Vorige Seite" disabled={!page} onClick={() => set(page - 1)}>
        <ChevronLeft size={16} />
      </button>
      {page + 1} / {Math.max(1, Math.ceil(total / 12))}
      <button aria-label="Nächste Seite" disabled={(page + 1) * 12 >= total} onClick={() => set(page + 1)}>
        <ChevronRight size={16} />
      </button>
    </div>
  )
}
function Gallery({ draft, pick }: { draft: Draft; pick: (id: string) => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const [search, change] = useState(''),
    [page, set] = useState(0)
  const r = useLookup<ImageItem[]>('images', {
    search,
    iso: eventCountryCode(search),
    page,
    city: draft.city,
    country_code: parse(draft).value.country_code,
  })
  const total = r?.data?.[0]?.total ?? 0
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog aria-label="Bildbibliothek" ref={ref} className={s.gallery} onCancel={() => pick(draft.image_id)}>
      <div className={s.bar}>
        <h2>Bildbibliothek</h2>
        <button onClick={() => pick(draft.image_id)}>Schließen</button>
      </div>
      <div className={s.bar}>
        <input
          autoFocus
          aria-label="Bildsuche"
          placeholder="Land, Region, Ort oder Motiv"
          value={search}
          onChange={(e) => {
            change(e.target.value)
            set(0)
          }}
        />
        <a href="/admin/bildbibliothek" target="_blank" rel="noopener">
          <ImagePlus size={16} />
          Bild hinzufügen
        </a>
        <button onClick={() => pick('')}>Automatisch zuordnen</button>
      </div>
      <div className={s.bar}>
        <p>{r?.error ?? (!r ? 'Lade Motive …' : total + ' Motive · Ortsbezug zuerst')}</p>
        <Pages page={page} total={total} set={set} />
      </div>
      <div className={s.tiles}>
        {r?.data?.map((i) => (
          <button key={i.id} onClick={() => pick(i.id)} aria-pressed={i.id === draft.image_id}>
            <Image unoptimized width={320} height={180} alt="" loading="lazy" src={photo(i).file} />
            <strong>{i.title}</strong>
            <span>{i.tags || 'Standardmotiv'}</span>
            <small>
              {i.author} · {i.license}
            </small>
          </button>
        ))}
      </div>
    </dialog>
  )
}
function Target({
  kind,
  d,
  update,
}: {
  kind: 'series' | 'organizer'
  d: Draft
  update: (x: Partial<Draft>) => void
}) {
  const [active, set] = useState(false)
  const id = kind === 'series' ? 'series_id' : 'organizer_id'
  const results = useLookup<{ name: string; id: number; locality?: string }[]>(
    'targets',
    active ? { search: d[kind], kind } : null,
  )
  return (
    <div
      className={s.target}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) set(false)
      }}
    >
      <label>
        {kind === 'series' ? 'Veranstaltungsserie' : 'Veranstalter'}
        {d[id] ? ' · #' + d[id] : ''}
        <input
          value={d[kind]}
          onFocus={() => set(true)}
          placeholder="Suchen oder neu benennen"
          maxLength={200}
          onChange={(e) => {
            set(true)
            update({ [kind]: e.target.value, [id]: undefined })
          }}
        />
      </label>
      {active && (
        <div>
          {results?.data?.map((t) => (
            <button
              key={t.id}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                update({ [kind]: t.name, [id]: t.id })
                set(false)
              }}
            >
              {t.name} · {t.locality} #{t.id}
            </button>
          ))}
          <button onClick={() => set(false)}>Eingabe übernehmen</button>
        </div>
      )}
    </div>
  )
}
type Editing = { draft: Draft; original?: Row; index?: number }
function Editor({
  initial,
  close,
  complete,
}: {
  initial: Editing
  close: () => void
  complete: (d: Draft, id?: number) => Promise<void>
}) {
  const [d, set] = useState(initial.draft),
    [gallery, show] = useState(false),
    [busy, lock] = useState(false),
    [error, fail] = useState(''),
    [duplicates, warn] = useState<ImportRow>()
  const { value: v, errors, warning } = parse(d)
  const hints = useLookup<Suggestion[]>('suggest', [
    {
      title: v.title,
      city: v.city,
      country_code: v.country_code,
      region: v.region,
      category: v.category,
      event_date: v.event_date,
      slug: v.slug,
      image_id: v.image_id,
      organizer: v.organizer,
      series: v.series,
    },
  ])
  const hint = hints?.data?.[0],
    image = hint?.image
  const manual = d.lat !== '' || d.lon !== ''
  const point = manual
    ? d.lat && d.lon && Math.abs(+d.lat) <= 90 && Math.abs(+d.lon) <= 180
      ? [+d.lat, +d.lon]
      : undefined
    : hint && !hint.ambiguous && hint.lat != null && hint.lon != null
      ? [hint.lat, hint.lon]
      : undefined
  const update = (patch: Partial<Draft>) => {
    warn(undefined)
    fail('')
    set((old) => ({
      ...old,
      ...('city' in patch || 'country' in patch ? { lat: '', lon: '' } : {}),
      ...patch,
    }))
  }
  function field(k: keyof Draft, title: string, type = 'text', placeholder = '') {
    return (
      <label>
        {title}
        <input
          value={String(d[k] ?? '')}
          type={type}
          placeholder={placeholder}
          step={type === 'number' ? 'any' : undefined}
          onChange={(e) => update({ [k]: e.target.value })}
        />
      </label>
    )
  }
  async function submit() {
    lock(true)
    fail('')
    try {
      if (initial.index != null) {
        await complete(d)
        return
      }
      let candidate = duplicates?.draft ?? d
      if (!duplicates) {
        const [row] = await review([{ draft: d, index: 0, matches: [] }])
        candidate = row.draft
        if (row.matches.length) {
          warn(row)
          return
        }
      }
      const id = await save(candidate, initial.original)
      await complete(d, id)
    } catch (e) {
      fail((e as Error).message)
    } finally {
      lock(false)
    }
  }
  return (
    <>
      <div className={s.bar}>
        <div>
          <small>
            {initial.index
              ? 'CSV · Zeile ' + initial.index
              : d.source
                ? 'Vorlage · #' + d.source
                : d.id
                  ? 'Event · #' + d.id
                  : 'Kalender'}
          </small>
          <h1>
            {initial.index
              ? 'Import korrigieren'
              : d.source
                ? 'Neue Ausgabe anlegen'
                : d.id
                  ? 'Event bearbeiten'
                  : 'Event anlegen'}
          </h1>
        </div>
        <button disabled={busy} onClick={close}>
          Abbrechen
        </button>
      </div>
      <div className={s.editor}>
        <fieldset className={s.form} disabled={busy}>
          <h2>Veranstaltung</h2>
          {field('title', 'Veranstaltungsname *')}
          <div className={s.two}>
            {field('event_date', 'Datum *', 'date')}
            <label>
              Status
              <select
                value={d.status}
                onChange={(e) => update({ status: e.target.value as Draft['status'] })}
              >
                {Object.entries(states).map(([k, x]) => (
                  <option key={k} value={k}>
                    {x}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className={s.two}>
            <Target kind="organizer" d={d} update={update} />
            <Target kind="series" d={d} update={update} />
          </div>
          {hint?.reuse && !d.series ? (
            <p>Bestehende Serie erkannt · {hint.reuse.name}</p>
          ) : (
            d.series && (
              <p>
                {hint?.organizers?.length ? 'Veranstalter gefunden' : 'Veranstalter prüfen'} ·{' '}
                {hint?.series?.length ? 'Serie gefunden' : 'Neue Serie'}
              </p>
            )
          )}
          {field('km', 'Distanzen in km *', 'text', '12; 25; 42.5')}
          {field('official_url', 'Offizielle Website', 'text', 'https://…')}
          {warning && <p>{warning}</p>}
          <label>
            Beschreibung
            <textarea
              rows={3}
              value={d.description}
              onChange={(e) => update({ description: e.target.value })}
            />
          </label>
          <h2>Ort und Landschaft</h2>
          <div className={s.two}>
            {field('city', 'Veranstaltungsort *')}
            {field('country', 'Land *', 'text', 'Deutschland oder DE')}
            {field('region', 'Region')}
            {field('category', 'Landschaftskategorie', 'text', 'z. B. alpin')}
          </div>
          <div className={s.note}>
            <MapPin size={18} />
            {point
              ? (manual ? 'Manuelle Position' : 'Ortsmittelpunkt gefunden') + ' · ' + point.join(', ')
              : !hints
                ? 'Prüfe Standort …'
                : hint?.ambiguous
                  ? 'Mehrdeutiger Ort · bitte prüfen'
                  : 'Ort ungeklärt · kein Lichtpunkt'}
          </div>
          <details>
            <summary>Koordinaten korrigieren</summary>
            <div className={s.two}>
              {field('lat', 'Breitengrad', 'number')}
              {field('lon', 'Längengrad', 'number')}
            </div>
            <button onClick={() => update({ lat: '', lon: '' })}>Ortsabgleich verwenden</button>
          </details>
        </fieldset>
        <aside>
          <small>Öffentliche Kartenvorschau</small>
          <div className={s.preview} inert>
            <EventCard
              event={{
                id: d.id || 0,
                title: d.title || 'Veranstaltungsname',
                date: v.event_date,
                slug: v.slug,
                city: d.city || 'Ort',
                country: v.country,
                countryCode: v.country_code,
                brand: d.organizer,
                km: v.distances,
                point,
                photo: image ? photo(image) : undefined,
                distances: v.distances.filter((x) => x > 0).map((x) => x + ' km'),
              }}
              favorites={<span />}
            />
          </div>
          <div className={s.form}>
            <small>
              {d.image_id
                ? 'Manuelle Bildauswahl'
                : hint?.priority === 7
                  ? 'Saisonales Standardmotiv'
                  : 'Automatischer Bildvorschlag'}
            </small>
            {image && (
              <>
                <strong>{image.title}</strong>
                <p>
                  {image.tags} · {image.author} · {image.license}
                </p>
              </>
            )}
            <button disabled={busy} onClick={() => show(true)}>
              <ImagePlus size={17} />
              Bild auswählen
            </button>
            {errors.map((x) => (
              <p key={x}>{x}</p>
            ))}
            {duplicates && <EventDuplicateMatches matches={duplicates.matches} />}
            {(error || hints?.error) && <p role="alert">{error || hints?.error}</p>}
            <button className={s.gold} disabled={busy || !!errors.length || !hint} onClick={submit}>
              <Check size={18} />
              {busy
                ? 'Speichere …'
                : initial.index
                  ? 'Korrektur übernehmen'
                  : duplicates
                    ? 'Trotz Ähnlichkeit speichern'
                    : d.id
                      ? 'Änderungen speichern'
                      : 'Veranstaltung anlegen'}
            </button>
          </div>
        </aside>
      </div>
      {gallery && (
        <Gallery
          draft={d}
          pick={(image_id) => {
            update({ image_id })
            show(false)
          }}
        />
      )}
    </>
  )
}
const filters = { search: '', country: '', date: '', year: '', status: '', unresolved: false, page: 0 }
export default function Management() {
  const [q, set] = useState(filters),
    [version, reload] = useState(0)
  const r = useLookup<Row[]>('list', { ...q, version })
  const [editing, open] = useState<Editing>(),
    [batch, browse] = useState<ImportRow[]>(),
    [busy, lock] = useState(false),
    [message, notify] = useState('')
  function filter(patch: Partial<typeof filters>) {
    set({ ...q, page: 0, ...patch })
  }
  function start(x: Editing) {
    open(x)
    notify('')
    window.scrollTo(0, 0)
  }
  async function copyEdition(x: Row) {
    const draft = edit(x, true)
    lock(true)
    try {
      if (!draft.image_id) {
        const [prior] = await query<Suggestion[]>('suggest', [x])
        // Keep a specific motif, but let seasonal defaults follow the new date.
        if (prior.image && prior.priority !== 7) draft.image_id = prior.image.id
      }
      start({ draft })
    } catch (error) {
      notify((error as Error).message)
    } finally {
      lock(false)
    }
  }
  async function load(file?: File) {
    if (!file || busy) return
    lock(true)
    notify('Prüfe Kalender, Bilder und Orte …')
    try {
      browse(await review(csv(await file.text())))
      notify('')
    } catch (e) {
      notify((e as Error).message)
    } finally {
      lock(false)
    }
  }
  async function run() {
    if (!batch || busy) return
    lock(true)
    let created = 0,
      skipped = 0,
      failed = 0
    const result = [...batch]
    try {
      for (const [i, row] of result.entries()) {
        if (row.done || row.skip) {
          skipped++
          continue
        }
        if (row.error || parse(row.draft).errors.length) {
          failed++
          continue
        }
        try {
          await save(row.draft)
          result[i] = { ...row, done: true }
          created++
        } catch (e) {
          result[i] = { ...row, error: (e as Error).message }
          failed++
        }
      }
      browse(result)
      reload((x) => x + 1)
      notify(
        'Import abgeschlossen · ' +
          created +
          ' angelegt · ' +
          skipped +
          ' übersprungen · ' +
          failed +
          ' fehlerhaft',
      )
    } finally {
      lock(false)
    }
  }
  const total = Number(r?.data?.[0]?.total || 0)
  return (
    <main className={s.root}>
      <div className={s.wrap}>
        <div className={s.nav}>
          <Link href="/admin">Adminbereich</Link>
          <span>ULTIMATE HIKING LEAGUE</span>
        </div>
        {!r ? (
          <p>Kalender wird geladen …</p>
        ) : r.error ? (
          <p role="alert">{r.error}</p>
        ) : editing ? (
          <Editor
            initial={editing}
            close={() => open(undefined)}
            complete={async (d, id) => {
              if (batch) {
                browse(
                  await review(
                    batch.map((row) =>
                      row.index === editing.index ? { index: row.index, draft: d, matches: [] } : row,
                    ),
                  ),
                )
              } else {
                notify('Veranstaltung #' + id + ' gespeichert')
                set({ ...filters, search: String(id) })
                reload((x) => x + 1)
              }
              open(undefined)
              window.scrollTo(0, 0)
            }}
          />
        ) : (
          <>
            <div className={s.bar}>
              <div>
                <small>Event Management</small>
                <h1>{batch ? 'CSV-Import' : 'Veranstaltungen'}</h1>
              </div>
              <div className={s.line}>
                {batch ? (
                  <button
                    disabled={busy}
                    onClick={() => {
                      browse(undefined)
                      notify('')
                    }}
                  >
                    Zur Übersicht
                  </button>
                ) : (
                  <>
                    <button
                      onClick={() => {
                        browse([])
                        notify('')
                      }}
                    >
                      <FileUp size={17} />
                      CSV-Import
                    </button>
                    <button className={s.gold} onClick={() => start({ draft: empty })}>
                      <Plus size={19} />
                      Event anlegen
                    </button>
                  </>
                )}
              </div>
            </div>
            {message && (
              <div className={s.note} role="status">
                {message}
              </div>
            )}
            {batch ? (
              <section>
                <div className={s.bar}>
                  <p>Vor der Übernahme prüfen. Ähnliche Events werden zunächst übersprungen.</p>
                  <button className={s.gold} disabled={busy} onClick={downloadEventCsvTemplate}>
                    CSV-Vorlage herunterladen
                  </button>
                </div>
                <label
                  className={s.drop}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault()
                    void load(e.dataTransfer.files[0])
                  }}
                >
                  <FileUp />
                  CSV auswählen oder hierher ziehen
                  <input
                    type="file"
                    accept=".csv,text/csv"
                    className="sr-only"
                    disabled={busy}
                    onChange={(e) => {
                      void load(e.target.files?.[0])
                      e.target.value = ''
                    }}
                  />
                </label>
                {batch.length > 0 && (
                  <>
                    <div className={s.bar}>
                      <h2>{batch.length} Zeilen zur Prüfung</h2>
                      <button
                        className={s.gold}
                        disabled={
                          busy ||
                          !batch.some((x) => !x.done && !x.skip && !x.error && !parse(x.draft).errors.length)
                        }
                        onClick={run}
                      >
                        {busy ? 'Import läuft …' : 'Auswahl importieren'}
                      </button>
                    </div>
                    {batch.map((row) => {
                      const { draft: d, index, done, skip, hint, matches } = row
                      const problem = row.error || parse(d).errors.join(' · ')
                      return (
                        <div key={index} className={s.row}>
                          <span>#{index}</span>
                          {hint?.image ? (
                            <Image
                              unoptimized
                              width={320}
                              height={180}
                              className={s.thumb}
                              src={photo(hint.image).file}
                              loading="lazy"
                              alt={hint.image.title}
                            />
                          ) : (
                            <span />
                          )}
                          <div>
                            <strong>{d.title || 'Ohne Titel'}</strong>
                            <p>
                              {d.city} · {d.country} · {d.event_date} · {d.km} km
                            </p>
                            <p>
                              {hint?.ambiguous
                                ? 'Ort mehrdeutig'
                                : hint?.lat != null || d.lat
                                  ? 'Position vorhanden'
                                  : 'Ort offen'}{' '}
                              ·{' '}
                              {hint?.priority === 7
                                ? 'Standardmotiv'
                                : hint?.image
                                  ? 'Bildvorschlag'
                                  : 'Bild offen'}{' '}
                              ·{' '}
                              {hint?.reuse?.name ||
                                (hint?.series?.length ? 'Serie gefunden' : d.series || 'Keine Serie')}
                            </p>
                            <EventDuplicateMatches matches={matches} />
                          </div>
                          <div>
                            <small>
                              {done ? 'Importiert' : problem || (skip ? 'Überspringen' : 'Bereit')}
                            </small>
                            {!done && (
                              <label>
                                <input
                                  disabled={busy || !!problem}
                                  type="checkbox"
                                  checked={!problem && !skip}
                                  onChange={() =>
                                    browse(batch.map((x) => (x === row ? { ...row, skip: !skip } : x)))
                                  }
                                />{' '}
                                Importieren
                              </label>
                            )}
                          </div>
                          {!done && (
                            <button disabled={busy} onClick={() => start({ draft: d, index })}>
                              Korrigieren
                            </button>
                          )}
                        </div>
                      )
                    })}
                  </>
                )}
              </section>
            ) : (
              <>
                <div className={s.filters}>
                  <label>
                    Suche
                    <div>
                      <Search size={16} />
                      <input
                        value={q.search}
                        onChange={(e) => filter({ search: e.target.value })}
                        placeholder="Titel, Veranstalter, Ort oder ID"
                      />
                    </div>
                  </label>
                  <label>
                    Land
                    <input
                      value={q.country}
                      placeholder="Alle Länder"
                      onChange={(e) => filter({ country: e.target.value })}
                    />
                  </label>
                  <label>
                    Jahr
                    <input
                      inputMode="numeric"
                      placeholder="Alle"
                      value={q.year}
                      maxLength={4}
                      onChange={(e) => filter({ year: e.target.value })}
                    />
                  </label>
                  <label>
                    Datum
                    <input type="date" value={q.date} onChange={(e) => filter({ date: e.target.value })} />
                  </label>
                  <label>
                    Status
                    <select value={q.status} onChange={(e) => filter({ status: e.target.value })}>
                      <option value="">Alle</option>
                      {Object.entries(states).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button onClick={() => set(filters)}>Zurücksetzen</button>
                </div>
                <div className={s.bar}>
                  <h2>{total.toLocaleString('de')} Treffer</h2>
                  <label>
                    <input
                      type="checkbox"
                      checked={q.unresolved}
                      onChange={(e) => filter({ unresolved: e.target.checked })}
                    />{' '}
                    Nur offene Ortszuordnungen
                  </label>
                  <Pages page={q.page} total={total} set={(page) => filter({ page })} />
                </div>
                {r.data?.map((x) => (
                  <div key={x.id} className={s.row}>
                    <div>
                      <small>#{x.id}</small>
                      <p>{x.event_date?.split('-').reverse().join('.')}</p>
                    </div>
                    <span>{countryToFlag(x.country_code)}</span>
                    <div>
                      <strong>{x.title}</strong>
                      <p>
                        {x.city} · {x.organizer || '—'}
                      </p>
                    </div>
                    <div>
                      <small>{states[x.status] || x.status}</small>
                      <p>{x.distances?.join(' / ')} km</p>
                    </div>
                    <div className={s.line}>
                      <button disabled={busy} onClick={() => start({ draft: edit(x), original: x })}>
                        Bearbeiten
                      </button>
                      <button
                        aria-label={'Neue Ausgabe anlegen · ' + x.title}
                        title="Neue Ausgabe anlegen"
                        disabled={busy}
                        onClick={() => void copyEdition(x)}
                      >
                        <Copy size={17} />
                      </button>
                    </div>
                  </div>
                ))}
                {!total && <p>Keine passenden Veranstaltungen gefunden.</p>}
              </>
            )}
          </>
        )}
      </div>
    </main>
  )
}
