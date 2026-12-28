import test from 'node:test'
import assert from 'node:assert/strict'
import { parse, TYPE, type MessageFormatElement } from '@formatjs/icu-messageformat-parser'
import { catalogs } from '../i18n/catalogs.js'
import { languageNames, registeredLanguages } from '../i18n/language-register.js'
import { resolveLanguage } from '../i18n/locales.js'
import { formatProfileDate, formatProfileSpeed } from '../i18n/display.js'
import { existsSync } from 'node:fs'
import paths from '../i18n/public-paths.json' with { type: 'json' }

test('registered languages, variants and publication remain separate', () => {
  assert.deepEqual([1, 2, 3, 4].map(phase => registeredLanguages.filter(l => languageNames[l].phase === phase).length), [8, 6, 11, 10])
  assert.deepEqual(Object.keys(catalogs).sort(), [...registeredLanguages].sort())
  for (const code of registeredLanguages) {
    const { tag } = languageNames[code]
    assert.equal(resolveLanguage(null, tag, registeredLanguages, 'en'), code)
  }
  for (const [tag, locale] of Object.entries({ 'no-NO': 'nb', 'no-NO-NY': 'nn', 'sr-Cyrl': 'sr', cnr: 'cnr', 'uk-UA': 'uk', 'ru-RU': 'ru' })) {
    assert.equal(resolveLanguage(null, tag, registeredLanguages, 'en'), locale)
  }
  assert.equal(resolveLanguage('nn', 'nb-NO', registeredLanguages, 'en'), 'nn')
  assert.equal(formatProfileSpeed(4.75, 'fr'), '4,75')
  assert.equal(formatProfileDate('2027-01-01', 'en'), '01/01/2027')
})

test('all established language paths have a shared page', () => {
  for (const path of [...paths, '/events/[slug]', '/organizers/[slug]', '/challenges/[slug]', '/[hiker]']) {
    assert.ok(existsSync(new URL('../app/localized/[locale]' + path + '/page.tsx', import.meta.url)), path)
  }
})

function signature(text: string, locale: string, key: string) {
  assert.ok(text.trim() && !text.includes('�'), key)
  const fields = new Set<string>()
  function visit(nodes: MessageFormatElement[]) {
    for (const n of nodes) {
      if (n.type === TYPE.literal || n.type === TYPE.pound) continue
      fields.add(n.type + ':' + n.value + ('style' in n ? JSON.stringify(n.style) : ''))
      if (n.type === TYPE.tag) visit(n.children)
      if (n.type === TYPE.select || n.type === TYPE.plural) {
        const options = Object.keys(n.options).sort()
        assert.ok(options.includes('other'), key)
        if (n.type === TYPE.select) fields.add(n.value + options.join(','))
        else {
          fields.add(n.value + n.pluralType + n.offset + options.filter(o => o.startsWith('=')).join(','))
          const categories = new Intl.PluralRules(locale, { type: n.pluralType }).resolvedOptions().pluralCategories
          for (const option of options) assert.ok(/^=\d+$/.test(option) || categories.some(c => c === option), key + ':' + option)
        }
        for (const option of Object.values(n.options)) visit(option.value)
      }
    }
  }
  visit(parse(text))
  return [...fields].sort()
}

for (const [locale, load] of Object.entries(catalogs)) {
  test('complete ICU catalog ' + locale, async () => {
    const index = (data: Record<string, Record<string, string>>, lang: string) => Object.fromEntries(
      Object.entries(data).flatMap(([ns, group]) => Object.entries(group).map(([key, text]) =>
        [ns + '.' + key, signature(text, lang, lang + '.' + ns + '.' + key)])))
    const actual = index(await load(), locale)
    const expected = index(await catalogs.en(), 'en')
    assert.deepEqual(Object.keys(actual).sort(), Object.keys(expected).sort())
    for (const key of Object.keys(expected)) assert.deepEqual(actual[key], expected[key], locale + ':' + key)
  })
}

test('expanded catalogs preserve scripts, deadlines and render plural counts', async () => {
  const { IntlMessageFormat } = await import('intl-messageformat')
  for (const code of registeredLanguages) {
    const { phase, tag } = languageNames[code]
    if (phase === 1) continue
    const messages = await catalogs[code]()
    const script = ['sr', 'uk', 'ru', 'bg'].includes(code) ? /\p{Script=Cyrillic}/u
      : code === 'el' ? /\p{Script=Greek}/u : /\p{Script=Latin}/u
    assert.match(messages.hotyGuide.best, script, code)
    assert.match(messages.hotyGuide.cutoff, /(?=.*31).*23:00 CET.*Europe\/Berlin/, code)
    for (const [group, entries] of Object.entries(messages)) {
      for (const [key, value] of Object.entries(entries)) {
        const path = [code, group, key].join('.')
        assert.doesNotMatch(value, /⁇|<unk>|�/, path)
        if (code === "is") assert.doesNotMatch(value, /[đūŪķũ]/u, path)
        if (!value.includes(', plural,')) continue
        const format = new IntlMessageFormat(value, tag)
        for (const count of [0, 1, 2, 3, 5, 11, 21, 100]) {
          const result = format.format({ count })
          assert.ok(typeof result === 'string' && /\p{N}/u.test(result) && !/[{}#]/.test(result), path)
        }
      }
    }
  }
})

test('the five withdrawal periods retain the fourteen-day figure', async () => {
  // Match written forms too. This checks numbers, not legal equivalence.
  const fourteen = {
    de: /\b14\b|vierzehn/giu,
    en: /\b14\b|fourteen/giu,
    fr: /\b14\b|quatorze/giu,
    nl: /\b14\b|veertien/giu,
    it: /\b14\b|quattordici/giu,
    es: /\b14\b|catorce/giu,
    pl: /\b14\b|czternast|czternaście/giu,
    cs: /\b14\b|čtrnáct/giu,
    da: /\b14\b|fjorten/giu,
    nb: /\b14\b|fjorten/giu,
    hu: /\b14\b|tizennégy/giu,
    sv: /\b14\b|fjorton/giu,
    is: /\b14\b|fjórtán/giu,
    pt: /\b14\b|catorze|quatorze/giu,
    el: /\b14\b|δεκατέσσερ|δεκατεσσάρ|δεκατεσσάρω|δεκατέσσε/giu,
    fi: /\b14\b|neljän|neljätoista/giu,
    sl: /\b14\b|štirinajst/giu,
    sk: /\b14\b|štrnás/giu,
    et: /\b14\b|neljateist/giu,
    lt: /\b14\b|keturiolik/giu,
    lv: /\b14\b|četrpadsmit/giu,
    sr: /\b14\b|четрнаест/giu,
    ro: /\b14\b|paisprezece/giu,
    bg: /\b14\b|четиринадесет/giu,
    hr: /\b14\b|četrnaest/giu,
    ca: /\b14\b|catorze/giu,
    lb: /\b14\b|véierzéng/giu,
    ga: /\b14\b|ceithre|cheithre/giu,
    mt: /\b14\b|erbat|erbatax/giu,
    tr: /\b14\b|on.dört/giu,
    rm: /\b14\b|quattordesch|quatterdesch/giu,
    cnr: /\b14\b|četrnaest/giu,
    nn: /\b14\b|fjorten/giu,
    uk: /\b14\b|чотирнадц/giu,
    ru: /\b14\b|четырнадц/giu,
  }
  for (const locale of registeredLanguages) {
    const { withdrawal } = await catalogs[locale]()
    const original = languageNames[locale].phase > 1
    if (original) {
      const de = await catalogs.de()
      const current = await catalogs[locale]()
      assert.equal(withdrawal.body, de.withdrawal.body, locale)
      assert.equal(current.purchase.body, de.purchase.body, locale)
      assert.equal(current.checkoutForm.acceptEnd, de.checkoutForm.acceptEnd, locale)
      assert.equal(current.withdrawalForm.confirm, de.withdrawalForm.confirm, locale)
      assert.equal(current.privacy.intro, de.privacy.intro, locale)
    }
    assert.equal(withdrawal.body.match(fourteen[original ? 'de' : locale])?.length, 5, locale)
  }
})
