'use client'
import { useEffect, useRef, useState } from 'react'
import { copy } from './copy'
import { badgeUrl, yearFor } from './endurance'
import { artwork, paint } from './render'
import { owned, type Owned } from './api'
import css from './ui.module.css'

function load(url: string) {
  const img = new Image()
  img.crossOrigin = 'anonymous'
  img.referrerPolicy = 'no-referrer'
  img.src = url
  return img.decode().then(() => img)
}
const clamp = (v: number) => Math.min(1, Math.max(-1, v))
function save(file: File) {
  const url = URL.createObjectURL(file)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = file.name
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

export default function Studio({ award, lang, close }: { award: Owned; lang: string; close: () => void }) {
  const t = copy(lang)
  const modal = useRef<HTMLDialogElement>(null)
  const picker = useRef<HTMLInputElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [height, format] = useState(1350)
  const [file, select] = useState<File>()
  const [photo, source] = useState<HTMLImageElement>()
  const [layers, art] = useState<HTMLImageElement[]>()
  const [failed, fail] = useState(false)
  const [zoom, scale] = useState(1)
  const [x, moveX] = useState(0)
  const [y, moveY] = useState(0)
  const [busy, wait] = useState(false)
  const [ready, prepare] = useState<File>()
  const drag = useRef<{ x: number; y: number } | undefined>(undefined)
  useEffect(() => {
    const el = modal.current!
    el.showModal()
    return () => el.close()
  }, [])
  useEffect(() => {
    let active = true
    art(undefined)
    Promise.all([
      badgeUrl(award.code,artwork(award.emblem,award.season),award.season,award.country).then(load),
      load(award.overlay.replace('/1920.webp', '/' + height + '.webp?v=2')),
    ])
      .then((images) => {
        if (active) art(images)
      })
      .catch(() => {
        if (active) fail(true)
      })
    return () => {
      active = false
    }
  }, [award, height])
  useEffect(() => {
    let active = true
    const url = file ? URL.createObjectURL(file) : award.photo
    if (url)
      load(url)
        .then((img) => {
          if (active) source(img)
        })
        .catch(() => {
          if (active) fail(true)
        })
    return () => {
      active = false
      if (file && url) URL.revokeObjectURL(url)
    }
  }, [file, award])
  const ratio = photo ? Math.max(1080 / photo.width, height / photo.height) * zoom : 1
  const dx = photo ? (photo.width * ratio - 1080) / 2 : 0
  const dy = photo ? (photo.height * ratio - height) / 2 : 0
  useEffect(() => {
    paint(canvas.current!, award, lang, photo, layers ?? [], x, y, zoom)
  }, [award, height, photo, layers, x, y, lang, zoom])
  async function output() {
    wait(true)
    try {
      const fresh = await owned(award.code, award.season, lang)
      if (JSON.stringify(fresh) !== JSON.stringify(award)) throw Error('Award changed')
      if (!photo || !layers) throw Error('Missing image')
      const target = document.createElement('canvas')
      target.width = 1080
      target.height = height
      paint(target, fresh, lang, photo, layers, x, y, zoom)
      const blob = await new Promise<Blob | null>((resolve) => target.toBlob(resolve, 'image/png'))
      if (!blob) throw Error('Canvas')
      const result = new File([blob], 'UHL-' + award.code + '-' + yearFor(award) + '-' + height + '.png', {
        type: 'image/png',
      })
      prepare(result)
      if (!canSend(result)) save(result)
    } catch {
      fail(true)
    } finally {
      wait(false)
    }
  }
  function choose(f?: File) {
    prepare(undefined)
    if (f !== file) {
      source(undefined)
      fail(false)
      select(f)
    }
    moveX(0)
    moveY(0)
    scale(1)
  }
  return (
    <dialog ref={modal} aria-label="UHL Achievement Share Studio" onCancel={close} className={css.studio}>
      <header className="mb-3 flex items-center justify-between">
        <b>UHL Achievement Share Studio</b>
        <button aria-label="×" onClick={close} className="h-11 w-11 text-2xl">
          ×
        </button>
      </header>
      <div className={css.sources}>
        {award.photo && (
          <button type="button" className={css.button} disabled={busy} aria-pressed={!file} onClick={() => choose()}>
            {t.profile}
          </button>
        )}
        <button type="button" className={css.button} disabled={busy} aria-pressed={!!file} onClick={() => picker.current?.click()}>
          {file && lang === 'de' ? 'Foto wechseln' : t.choose}
        </button>
        <input ref={picker} hidden type="file" accept="image/*" onChange={(e) => {
          const selected = e.target.files?.[0]
          if (selected) choose(selected)
          e.target.value = ''
        }} />
      </div>
      <div className={css.work}>
        <canvas
          ref={canvas}
          width="1080"
          height={height}
          aria-label={award.title}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId)
            drag.current = { x: e.clientX, y: e.clientY }
          }}
          onPointerMove={(e) => {
            if (!drag.current || busy) return
            const f = 1080 / e.currentTarget.getBoundingClientRect().width
            if (dx > 0) moveX(clamp(x + ((e.clientX - drag.current.x) * f) / dx))
            if (dy > 0) moveY(clamp(y + ((e.clientY - drag.current.y) * f) / dy))
            drag.current = { x: e.clientX, y: e.clientY }
            prepare(undefined)
          }}
          onLostPointerCapture={() => {
            drag.current = undefined
          }}
        />
        <fieldset disabled={busy} className={css.tools} onChange={() => prepare(undefined)}>
          <select
            value={height}
            aria-label="px"
            onChange={(e) => {
              if (height !== Number(e.target.value)) {
                art(undefined)
                prepare(undefined)
                format(Number(e.target.value))
              }
            }}
          >
            {[1920, 1350, 1080].map((h) => (
              <option key={h} value={h}>
                1080 × {h} px
              </option>
            ))}
          </select>
          <label>
            Zoom ·{' '}
            {new Intl.NumberFormat(lang, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(zoom)}
            ×
            <input
              type="range"
              min="1"
              max="5"
              step=".01"
              value={zoom}
              onChange={(e) => scale(+e.target.value)}
            />
          </label>
          <label>
            ↔ X
            <input
              type="range"
              min="-1"
              max="1"
              step=".01"
              value={x}
              onChange={(e) => moveX(+e.target.value)}
            />
          </label>
          <label>
            ↕ Y
            <input
              type="range"
              min="-1"
              max="1"
              step=".01"
              value={y}
              onChange={(e) => moveY(+e.target.value)}
            />
          </label>
          {failed && <span role="alert">⚠ {t.choose}</span>}
          {ready ? (
            <>
              {canSend(ready) && (
                <button
                  className={css.button}
                  onClick={async () => {
                    try {
                      await navigator.share({ files: [ready] })
                    } catch (e) {
                      if (!(e instanceof DOMException && e.name === 'AbortError')) save(ready)
                    }
                  }}
                >
                  {t.share}
                </button>
              )}
              <button className={css.button} onClick={() => save(ready)}>
                {t.download}
              </button>
            </>
          ) : (
            <button className={css.button} disabled={!layers || !photo || busy} onClick={output}>
              {busy ? '…' : t.download} · PNG
            </button>
          )}
        </fieldset>
      </div>
    </dialog>
  )
}
function canSend(file: File) {
  try {
    return typeof navigator.share === 'function' && navigator.canShare?.({ files: [file] }) === true
  } catch {
    return false
  }
}
