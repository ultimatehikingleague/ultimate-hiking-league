import s from './hoty.module.css'

export default function Unit({ points, unit }: { points: string; unit: string }) {
  return (
    <small className={s.unit} aria-label={points}>
      &nbsp;{unit}
    </small>
  )
}
