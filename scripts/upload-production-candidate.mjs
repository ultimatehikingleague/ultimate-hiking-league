import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { changesBetween } from './release-source.mjs'

const [revision, option, ...extra] = process.argv.slice(2)
if (!/^[a-f0-9]{40}$/.test(revision ?? '') || extra.length || (option && option !== '--check-only')) {
  throw Error('Usage: node scripts/upload-production-candidate.mjs <full approved commit SHA> [--check-only]')
}

const git = (...args) => execFileSync('git', args, { maxBuffer: 128 * 1024 * 1024 })
if (git('rev-parse', '--verify', revision + '^{commit}').toString().trim() !== revision) {
  throw Error('Expected the exact approved Git commit')
}

const exportRoot = mkdtempSync(join(tmpdir(), 'uhl-vercel-export-'))
try {
  const expected = Object.create(null)
  const privatePath = /(?:^|\/)(?:\.env[^/]*|\.shop-private|\.private|\.vercel|node_modules|\.next|id_(?:rsa|ed25519)|[^/]+\.(?:env|pem|key|pfx|p12))(?:\/|$)/i
  const secret = /-----BEGIN [^-\r\n]*PRIVATE KEY-----|\b(?:github_pat_[A-Za-z0-9_]{20,}|gh[pousr]_[A-Za-z0-9]{20,}|sk_live_[A-Za-z0-9]{16,}|sb_secret_[\w-]{16,}|AKIA[A-Z0-9]{16})\b|\b(?:GARMIN_TOKEN_KEY|GARMIN_CLIENT_SECRET|SUPABASE_SERVICE_ROLE_KEY)\s*=\s*["']?[A-Za-z0-9_-]{32,}/
  const tree = git('ls-tree', '-r', '-z', revision).toString().split('\0').filter(Boolean)
  const exported = git('archive', '--format=tar', revision)
  execFileSync('tar', ['-xf', '-', '-C', exportRoot], { input: exported })
  for (const entry of tree) {
    const tab = entry.indexOf('\t')
    const name = entry.slice(tab + 1)
    if (!/^100(?:644|755) blob /.test(entry) || privatePath.test(name)) {
      throw Error('Prohibited export entry: ' + name)
    }
    const content = readFileSync(join(exportRoot, name))
    if (secret.test(content.toString('utf8'))) throw Error('Possible secret in ' + name)
    if (name !== '.gitignore') expected[name] = createHash('sha1').update(content).digest('hex')
  }

  const linkPath = '.vercel/repo.json'
  const link = JSON.parse(readFileSync(linkPath, 'utf8'))
  mkdirSync(join(exportRoot, '.vercel'), { mode: 0o700 })
  writeFileSync(join(exportRoot, linkPath), JSON.stringify(link), { mode: 0o600 })
  const vercel = process.env.UHL_VERCEL_CLI || 'vercel'
  const args = ['deploy', '--prod', '--skip-domain', '--yes']
  const result = execFileSync(vercel, [...args, '--dry', '--format=json'], {
    cwd: exportRoot, maxBuffer: 32 * 1024 * 1024,
  })
  const dryRun = JSON.parse(result.toString())
  if (!Array.isArray(dryRun.files) || dryRun.files.length !== dryRun.fileCount) {
    throw Error('Missing complete Vercel dry-run manifest')
  }
  const actual = Object.create(null)
  for (const { path, sha } of dryRun.files) {
    if (typeof path !== 'string' || Object.hasOwn(actual, path) || !/^[a-f0-9]{40}$/.test(sha)) {
      throw Error('Invalid Vercel manifest entry')
    }
    actual[path] = sha
  }
  const differences = changesBetween(expected, actual)
  if (differences.length) throw Error('Upload manifest differs from Git: ' + differences.join(', '))
  console.log(`Vercel manifest verified against ${revision}: ${dryRun.fileCount} files`)
  if (option !== '--check-only') execFileSync(vercel, args, { cwd: exportRoot, stdio: 'inherit' })
} finally {
  rmSync(exportRoot, { recursive: true, force: true })
}
