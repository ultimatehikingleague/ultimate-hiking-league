export function isUpcomingOrToday(eventDate?: string | null) {
  if (!eventDate) return false
  const now = new Date()
  return new Date(eventDate) >= new Date(now.getFullYear(), now.getMonth(), now.getDate())
}
