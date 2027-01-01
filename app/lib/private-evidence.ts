export const evidenceBucket = 'uhl-evidence'
export const evidencePrefix = 'uhl-private:'
export type Kind = 'claim' | 'record'

export function uploadPath(kind: Kind, owner: string, extension: string) {
  return `${owner}/${kind}/${crypto.randomUUID()}.${extension}`
}

// Resolve paths only. Never fetch a URL supplied by an applicant.
export function evidenceLocation(reference: string, kind: Kind, owner: string) {
  if (reference.startsWith(evidencePrefix)) {
    const path = reference.slice(evidencePrefix.length)
    if (!path.startsWith(owner + '/' + kind + '/') ||
        !/^[a-f0-9-]{36}\/(claim|record)\/[a-f0-9-]{36}\.[a-z0-9]+$/.test(path)) return null
    return {bucket:evidenceBucket,path}
  }
  try {
    const url = new URL(reference)
    const prefix = '/storage/v1/object/public/' + kind + '-proofs/'
    if (!url.pathname.startsWith(prefix) || !/^https?:$/.test(url.protocol)) return null
    const path = decodeURIComponent(url.pathname.slice(prefix.length))
    if (/[\\?#\x00-\x1f]/.test(path) || path.split('/').some(s=>!s || s==='.' || s==='..')) return null
    if (kind === 'claim') return /^claim-\d+\/[a-zA-Z0-9._-]+$/.test(path)
      ? {bucket:evidenceBucket,path:'legacy/'+path} : null
    return {bucket:'record-proofs',path}
  } catch { return null }
}
