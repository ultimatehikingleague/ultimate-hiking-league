import { guide } from './guide'
import { labels } from './labels'
import s from './hoty.module.css'

export default function Unit({ locale }: { locale: string }) {
  return (
    <small className={s.unit} aria-label={labels(locale).points}>
      &nbsp;{guide(locale).unit}
    </small>
  )
}
