'use client'

import { Info } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useId, useRef } from 'react'
import { calendarPhotoLicenses, type CalendarPhoto } from '../lib/event-calendar-preview-photos'

const creditLinkClass = 'underline decoration-stone-400 underline-offset-4 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

export default function EventPhotoCredits({ photo }: { photo: CalendarPhoto }) {
  const t = useTranslations('eventCalendar')
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  return (
    <>
      <button
        type="button"
        aria-label={t('photoCredits')}
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
        className="absolute right-2 bottom-1 grid size-11 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        <span className="grid size-7 place-items-center rounded-full bg-[#181a19]/95 text-stone-200 ring-1 ring-white/25 hover:bg-stone-700">
          <Info aria-hidden="true" className="size-4" />
        </span>
      </button>

      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        className="fixed inset-0 m-auto max-h-[85dvh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-3xl border border-white/15 bg-[#1c1e1d] p-5 text-stone-100 shadow-2xl backdrop:bg-black/65 sm:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <h2 id={titleId} className="pt-2 text-xl font-bold">{t('photoCredits')}</h2>
          <form method="dialog">
            <button type="submit" className="min-h-11 rounded-xl border border-white/15 px-3 py-2 text-sm hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
              {t('closePhotoCredits')}
            </button>
          </form>
        </div>
        {photo.illustrative && <p className="mt-4 text-sm text-stone-300">{t('illustrativePhoto')}</p>}
        <dl className="mt-4 space-y-3 text-sm">
          <div>
            <dt className="font-semibold">{t('photoAuthor')}</dt>
            <dd className="mt-0.5 text-stone-300">{photo.author}</dd>
          </div>
          <div>
            <dt className="font-semibold">{t('photoTitle')}</dt>
            <dd className="mt-0.5 break-words text-stone-300">{photo.title}</dd>
          </div>
          <div>
            <dt className="font-semibold">{t('photoLicense')}</dt>
            <dd className="mt-0.5 text-stone-300">{photo.license.startsWith('UHL') ? <>© {photo.author} · UHL</> : <a href={calendarPhotoLicenses[photo.license]} className={creditLinkClass}>{photo.license}</a>}</dd>
          </div>
          <div>
            <dt className="font-semibold">{t('photoSource')}</dt>
            <dd className="mt-0.5 text-stone-300"><a href={photo.source} className={creditLinkClass}>{photo.sourceLabel ?? 'Wikimedia Commons'}</a></dd>
          </div>
          <div>
            <dt className="font-semibold">{t('photoEdits')}</dt>
            <dd className="mt-0.5 text-stone-300">{photo.edits || t('photoEditDetails')}</dd>
            {photo.license.startsWith('CC BY-SA') && <dd className="mt-1 text-stone-300">{t('photoShareAlike')}</dd>}
          </div>
        </dl>
      </dialog>
    </>
  )
}
