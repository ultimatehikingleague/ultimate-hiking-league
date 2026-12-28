import type Messages from '../messages/en.json'

// The shell is shared across routes. Forms and other page-specific groups use clientScope.
export function shellMessages({ ui, memberAlerts, weekly, rankNav, reviews }: typeof Messages) {
  return { ui, memberAlerts, weekly, rankNav, reviews }
}
