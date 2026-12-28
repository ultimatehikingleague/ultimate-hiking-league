import { useMessages } from 'next-intl'
import s from './hoty.module.css'
export default function Figures({ locale }: { locale: string }) {
  const g = useMessages().hotyGuide
  return (
    <dl className={s.figures}>
      {[g.performances, g.eventMax, g.seasonMax].map((label, i) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{[12, 100, 1200][i].toLocaleString(locale)}</dd>
        </div>
      ))}
    </dl>
  )
}
