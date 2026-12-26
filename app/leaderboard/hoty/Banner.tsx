import championship from './championship-2027.webp'
import Image, { getImageProps, type StaticImageData } from 'next/image'
import s from './hoty.module.css'

// One approved, pre-optimized photo per year. No substitute artwork.
const photos: Partial<Record<number, { wide: StaticImageData; mobile?: StaticImageData }>> = {
  2027: { wide: championship },
}
export default function Banner({ year, compact = false }: { year: number; compact?: boolean }) {
  const photo = photos[year]
  const Heading = compact ? 'h3' : 'h1'
  return (
    <header className={compact ? s.smallBanner : s.hero} lang="en" translate="no">
      {photo ? (
        <>
          <picture>
            {photo.mobile && (
              <source
                media="(max-width: 620px)"
                srcSet={getImageProps({ src: photo.mobile, alt: '', sizes: '100vw' }).props.srcSet}
                sizes="100vw"
              />
            )}
            <Image
              className={s.photo}
              unoptimized
              priority={!compact}
              src={photo.wide}
              alt={'Ultimate Hiking League Championship · Who will be Hiker of the Year? ' + year}
              sizes={compact ? '(max-width: 899px) 100vw, 600px' : '(max-width: 980px) 100vw, 980px'}
            />
          </picture>
          <Heading className="sr-only">Hiker of the Year (HOTY) {year}</Heading>
        </>
      ) : (
        <>
          <span className={s.eyebrow}>HOTY · {year}</span>
          <Heading>Hiker of the Year</Heading>
        </>
      )}
    </header>
  )
}
