import Image from 'next/image'
import type { CalendarPhoto } from '../lib/event-calendar-preview-photos'

export default function EventPhotoBackdrop({ photo, hero = false }: { photo: CalendarPhoto; hero?: boolean }) {
  return (
    <div aria-hidden="true" data-event-photo className={`pointer-events-none absolute inset-y-0 right-0 -z-10 w-full ${hero ? 'md:w-[85%]' : 'sm:w-[78%]'}`}>
      <div data-event-photo-image className="absolute inset-0 overflow-hidden">
        <Image
          src={photo.file}
          alt=""
          fill
          unoptimized
          loading={hero ? 'eager' : 'lazy'}
          sizes={hero ? '100vw' : '(min-width: 1280px) 460px, (min-width: 640px) 75vw, 100vw'}
          className="object-cover object-center"
        />
      </div>
      <div className="absolute inset-0 bg-[linear-gradient(90deg,#181a19_0%,#181a19ed_24%,#181a19ba_47%,#181a197a_68%,#181a1926_91%,#181a190c_100%),linear-gradient(0deg,#181a19c7_0%,#181a1966_19%,transparent_55%)]" />
      {hero && <div className="absolute inset-0 bg-[linear-gradient(90deg,#141312_0%,transparent_35%),linear-gradient(180deg,transparent_12%,#14131244_52%,#141312_100%)]" />}
    </div>
  )
}
