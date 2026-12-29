'use client'

import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import Image from 'next/image'
import type { Language } from '@/i18n/language-register'
import type { Award } from './api'
import { line } from './api'
import { familyLabels, familyName } from './families'
import { categories, copy } from './copy'
import { badgeUrl, awardDesign } from './endurance'
import { artwork } from './render'
import css from './ui.module.css'

const dismiss: Record<Language, string> = {
  de: 'Schließen',
  en: 'Close',
  fr: 'Fermer',
  nl: 'Sluiten',
  it: 'Chiudi',
  es: 'Cerrar',
  pl: 'Zamknij',
  cs: 'Zavřít',
  da: 'Luk',
  nb: 'Lukk',
  hu: 'Bezárás',
  sv: 'Stäng',
  is: 'Loka',
  pt: 'Fechar',
  el: 'Κλείσιμο',
  fi: 'Sulje',
  sl: 'Zapri',
  sk: 'Zavrieť',
  et: 'Sulge',
  lt: 'Uždaryti',
  lv: 'Aizvērt',
  sr: 'Zatvori',
  ro: 'Închide',
  bg: 'Затвори',
  hr: 'Zatvori',
  ca: 'Tanca',
  lb: 'Zoumaachen',
  ga: 'Dún',
  mt: 'Agħlaq',
  tr: 'Kapat',
  rm: 'Serrar',
  cnr: 'Zatvori',
  nn: 'Lukk',
  uk: 'Закрити',
  ru: 'Закрыть',
}

export function Emblem({
  award,
  season,
  locked = false,
  large = false,
}: {
  award: Award
  season: number
  locked?: boolean
  large?: boolean
}) {
  const historical = !!season && season !== 2026
  const design = awardDesign(award.code)
  const country = award.awards.find((w) => w.season === season)?.country
  const dynamic = award.code === 'uhl-aa-e01' || (!!season && season !== (design?.original ?? 2026) && !!design?.year)
  const src =
    historical && award.competition
      ? artwork(award.emblem, season)
      : !large
        ? award.emblem
        : award.emblem.replace(/\/(badge|2026)\.webp$/, '/detail.webp')
  const [url, setUrl] = useState(
    dynamic
      ? src.replace('/badge.webp', '/undated.webp').replace('/detail.webp', '/detail-undated.webp')
      : src,
  )
  useEffect(() => {
    if (!dynamic) return
    let active = true
    badgeUrl(award.code, src, season, country)
      .then((value) => {
        if (active) setUrl(value)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [award.code, src, season, dynamic, country])
  const size = large ? 1440 : 512
  return (
    <Image
      unoptimized
      loading={large ? 'eager' : 'lazy'}
      width={size}
      height={size}
      src={url}
      alt={award.text.title}
      className={large ? css.artwork : locked ? css.locked : undefined}
    />
  )
}

type Props = { award: Award; lang: string; close: () => void; onShare?: (season: number) => void }

export default function AchievementDetail({ award, lang, close, onShare }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const heading = useId()
  const t = copy(lang)
  const family = familyName(award, familyLabels(lang))
  const [season, select] = useState(award.awards[0]?.season ?? 0)
  const win = award.awards.find((w) => w.season === season)
  useLayoutEffect(() => {
    const dialog = ref.current!
    const { body, documentElement: root } = document
    const { scrollX, scrollY } = window
    const previous = { position: body.style.position, top: body.style.top, width: body.style.width }
    const overflow = root.style.overflow
    root.style.overflow = 'hidden'
    Object.assign(body.style, { position: 'fixed', top: -scrollY + 'px', width: '100%' })
    dialog.showModal()
    return () => {
      dialog.close()
      Object.assign(body.style, previous)
      root.style.overflow = overflow
      window.scrollTo({ left: scrollX, top: scrollY, behavior: 'instant' })
    }
  }, [])
  return (
    <dialog
      ref={ref}
      className={css.detail}
      aria-labelledby={heading}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div className={css.panel}>
        <button
          type="button"
          className={css.dismiss}
          aria-label={dismiss[lang as Language] ?? dismiss.en}
          onClick={close}
        >
          ×
        </button>
        <div className={css.contents} tabIndex={0}>
          <Emblem large key={season} award={award} season={season} />
          <h2 id={heading}>{award.text.title}</h2>
          <small lang={lang}>
            {[t.names[categories.indexOf(award.category)], family].filter(Boolean).join(' · ')}
          </small>
          <p>{award.text.description}</p>
          <p>{award.text.requirements}</p>
          {award.awards.length > 1 && (
            <div className={css.years}>
              {award.awards.map((w) => (
                <button
                  type="button"
                  key={w.season}
                  aria-pressed={season === w.season}
                  onClick={() => select(w.season)}
                >
                  {w.season}
                </button>
              ))}
            </div>
          )}
          {win && (
            <div className={css.result}>
              {!!win.season && <strong>{win.season}</strong>}
              <div>{line({ ...win, season: 0 }, lang)}</div>
              {onShare && (
                <button
                  type="button"
                  className={css.button}
                  onClick={() => {
                    close()
                    onShare(win.season)
                  }}
                >
                  {t.share}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </dialog>
  )
}
