export function normalizeEventOfficialUrl(input: string | null) {
  const value = input?.trim() ?? ''
  if (!value) return { url: null, error: null, warning: null }

  const invalid = {
    url: null,
    error: 'Die offizielle Eventseite muss eine gültige HTTP- oder HTTPS-Adresse mit Domain sein.',
    warning: null,
  }
  if (/[\s\x00-\x1f\x7f\\<>"`{}|^]|%(?![\da-f]{2})/i.test(value)) return invalid

  const hasProtocol = /^https?:\/\//i.test(value)
  const candidate = hasProtocol ? value : `https://${value}`
  const authority = candidate.slice(candidate.indexOf('://') + 3).split(/[/?#]/, 1)[0]
  if (!authority || !/^[^:@%]+(?::\d+)?$/.test(authority)) return invalid

  try {
    const url = new URL(candidate)
    const domain = /^(?:[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?\.)+(?:[a-z](?:[a-z\d-]{0,61}[a-z\d])?)\.?$/i
    if (!domain.test(url.hostname)) return invalid

    return {
      url: url.href,
      error: null,
      warning: url.protocol === 'http:'
        ? 'Dieser Link verwendet unverschlüsseltes HTTP. Verwende HTTPS, wenn der Veranstalter es anbietet.'
        : null,
    }
  } catch {
    return invalid
  }
}
