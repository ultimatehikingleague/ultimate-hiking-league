'use client'
import Unit from '../Unit'
import { useEffect, useState } from 'react'
import { supabase } from '../../../lib/supabase'
import s from './info.module.css'
type Score = { parts: number[]; points: number; annual: number; speed: number }
const start = { km: '50', gain: '500', pace: '5', actual: '50', hours: '10', minutes: '0' }
export default function Calculator({
  locale,
  seasonLimit,
  g,
  t,
}: {
  locale: string
  seasonLimit: string
  g: typeof import('../../../../messages/en.json')['hotyGuide']
  t: typeof import('../../../../messages/en.json')['hoty']
}) {
  const [values, set] = useState(start)
  const [timed, toggle] = useState(false)
  const [result, save] = useState<{ key: string; score: Score | null }>()
  const fmt = new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format
  const names = [t.distance, t.speed, t.ascent]
  const { km, gain, actual, hours, minutes, pace } = values
  const valid =
    [km, gain, ...(timed ? [actual, hours, minutes] : [pace])].every(
      (x) => x !== '' && Number.isFinite(+x) && +x >= 0,
    ) &&
    (!timed ||
      (Number.isInteger(+hours) &&
        Number.isInteger(+minutes) &&
        +minutes < 60 &&
        +hours * 60 + +minutes > 0 &&
        +hours * 60 + +minutes <= 2147483647))
  const key = valid
    ? JSON.stringify({
        km: +km,
        gain: +gain,
        ...(timed ? { actual: +actual, minutes: +hours * 60 + +minutes } : { pace: +pace }),
      })
    : ''
  useEffect(() => {
    if (!key) return
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      const { data, error } = await supabase
        .rpc('uhl_hoty_calculate', JSON.parse(key))
        .abortSignal(controller.signal)
      if (!controller.signal.aborted) save({ key, score: error ? null : data })
    }, 180)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [key])
  const score = result?.key === key ? result?.score : undefined
  function field(id: keyof typeof start, label: string, max: number, step: number, unit = '') {
    const update = (x: string) => set((prev) => ({ ...prev, [id]: x }))
    return (
      <div className={s.field}>
        <label htmlFor={'hoty-' + id}>
          {label} {unit}
        </label>
        <input
          id={'hoty-' + id}
          type="number"
          min={0}
          max={id === 'minutes' ? 59 : undefined}
          step={id === 'hours' || id === 'minutes' ? 1 : 'any'}
          inputMode={step === 1 ? 'numeric' : 'decimal'}
          value={values[id]}
          onChange={(e) => update(e.target.value)}
        />
        <input
          aria-label={label + ' ' + unit}
          type="range"
          min={0}
          max={max}
          step={step}
          value={Math.min(max, +values[id])}
          onChange={(e) => update(e.target.value)}
        />
      </div>
    )
  }
  return (
    <div className={s.box}>
      <div className={s.controls}>
        {field('km', t.distance, 150, 0.1, '· km')}
        <div className={s.tabs}>
          {[g.direct, g.timed].map((v, i) => (
            <button type="button" aria-pressed={timed === !!i} key={v} onClick={() => toggle(!!i)}>
              {v}
            </button>
          ))}
        </div>
        {timed ? (
          <>
            {field('actual', g.actual, 150, 0.1, '· km')}
            <p>{g.elapsed}</p>
            {field('hours', g.hours, 48, 1)}
            {field('minutes', g.minutes, 59, 1)}
            <b>
              {t.speed} · {score ? fmt(score.speed) : '–'} km/h
            </b>
          </>
        ) : (
          field('pace', t.speed, 7, 0.05, '· km/h')
        )}
        {field('gain', t.ascent, 3000, 10, '· m')}
        <button
          className={s.reset}
          onClick={() => {
            set(start)
            toggle(false)
          }}
        >
          {g.reset}
        </button>
      </div>
      <div className={s.results} aria-live="polite">
        <span>{g.per}</span>
        <div>
          <strong>{score ? fmt(score.points) : '–'}</strong> / 100
          <Unit points={t.points} unit={g.unit} />
        </div>
        {!valid ? <p>{g.invalid}</p> : score === null ? <p>{t.error}</p> : null}
        {names.map((n, i) => (
          <div className={s.part} key={n}>
            <div>
              {n}
              <b>
                {score ? fmt(score.parts[i]) : '–'} / {i ? 25 : 50}
                <Unit points={t.points} unit={g.unit} />
              </b>
            </div>
            <progress aria-label={n} max={i ? 25 : 50} value={score?.parts[i] ?? 0} />
          </div>
        ))}
        <div className={s.annual}>
          {g.annual}
          <br />
          <b>
            {score ? fmt(score.annual) : '–'} / {seasonLimit}
            <Unit points={t.points} unit={g.unit} />
          </b>
        </div>
        <small>{g.note}</small>
      </div>
    </div>
  )
}
