import type { EventMatch } from './event-duplicate-matching'

export function EventDuplicateMatches({ matches }: { matches: EventMatch[] }) {
  if (!matches.length) return null
  return (
    <div className="my-3 rounded-xl border border-amber-400/30 bg-amber-400/10 p-3 text-sm text-amber-100">
      <p className="font-semibold">Mögliche Dubletten</p>
      <ul className="mt-2 space-y-3">
        {matches.map(match => (
          <li key={match.key}>
            {match.slug ? (
              <a className="underline" href={`/events/${encodeURIComponent(match.slug)}`} target="_blank" rel="noreferrer">
                {match.title} (ID {match.key})
              </a>
            ) : <strong>{match.title} ({match.key})</strong>}
            <div>{[match.date, match.city, match.country, match.brand, match.distances.map(km => `${km} km`).join(', ')].filter(Boolean).join(' · ')}</div>
            <div>{match.reasons.join(' · ')}</div>
          </li>
        ))}
      </ul>
    </div>
  )
}
