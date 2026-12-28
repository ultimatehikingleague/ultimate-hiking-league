// Local export only. Never send email or modify Supabase configuration here.
import { mkdir, writeFile } from 'node:fs/promises'
import { authActions } from './auth-subjects.js'
import { catalogs } from '../i18n/catalogs.js'
import { registeredLanguages, languageNames } from '../i18n/language-register.js'

const target = process.argv[2]
if (!target) throw new Error('Provide an empty local output directory')
await mkdir(target, { recursive: true })
const escape = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const texts = await Promise.all(registeredLanguages.map(async code => {
  const d = await catalogs[code]()
  const [invite, magic_link, email_change, reauthentication] = authActions[code]
  return { code, subjects: { invite, magic_link, email_change, reauthentication,
    confirmation: d.mail.confirmEmail, recovery: d.resetPassword.title,
  }, labels: {
    confirmation: d.mail.confirmEmail, email_change: d.mail.confirmEmail,
    recovery: d.resetPassword.title, magic_link: d.login.signIn,
    invite: d.mail.welcome, reauthentication,
  } }
}))
for (const kind of Object.keys(texts[0].labels) as Array<keyof typeof texts[number]['labels']>) {
  // Resolve legacy preferences before the first login. Never interpolate user data as HTML.
  const preference = '{{ $raw := printf "%v" (or .Data.uhl_language .Data.preferred_language .Data.language .Data.locale "en") }}' +
    '{{ $code := $raw }}{{ if eq (len $raw) 5 }}{{ if or (eq (slice $raw 2 3) "-") (eq (slice $raw 2 3) "_") }}{{ $code = slice $raw 0 2 }}{{ end }}{{ end }}' +
    '{{ if or (eq $raw "sr-ME") (eq $raw "sr_ME") (eq $raw "sr-Latn-ME") }}{{ $code = "cnr" }}{{ else if eq $raw "sr-Cyrl" }}{{ $code = "sr" }}{{ else if eq $code "no" }}{{ $code = "nb" }}{{ end }}'
  // The same condition selects both fields. Header output is always a literal.
  function render(field: 'subjects' | 'labels') {
    function value(t: typeof texts[number]) {
      const text = t[field][kind].replaceAll("'", '’')
      if (!text.trim() || /[{}\r\n]/.test(text)) throw Error(t.code + '/' + kind)
      if (field === 'subjects') {
        if (/[<>&"]/.test(text)) throw Error('Unsafe subject ' + t.code)
        return text
      }
      return '<span lang="' + languageNames[t.code].tag + '">' + escape(text) + '</span>'
    }
    return preference + texts.filter(t => t.code !== 'en').map((t, i) =>
      '{{ ' + (i ? 'else if' : 'if') + ' eq $code "' + t.code + '" }}' + value(t)).join('') +
      '{{ else }}' + value(texts.find(t => t.code === 'en')!) + '{{ end }}'
  }
  const subject = 'Ultimate Hiking League – ' + render('subjects')
  const label = render('labels')
  const context = kind === 'invite' ? '<p>{{ .SiteURL }}</p>'
    : kind === 'email_change' ? '<p>{{ .Email }} → {{ .NewEmail }}</p>' : ''
  await writeFile(target + '/' + kind + '.subject.txt', subject, { flag: 'wx' })
  const body = kind === 'reauthentication' ? label + '<p>{{ .Token }}</p>'
    : '<a style="color:#eac67e" href="{{ .ConfirmationURL }}">' + label + '</a>'
  await writeFile(target + '/' + kind + '.html',
    '<div style="background:#181818;color:white;padding:28px;font:16px sans-serif"><h2>Ultimate Hiking League</h2>' + context + body + '</div>\n',
    { flag: 'wx' })
}
