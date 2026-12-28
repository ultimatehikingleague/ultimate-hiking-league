import test from 'node:test'
import assert from 'node:assert/strict'
import { communication, requestLanguage } from '../i18n/communication.js'
import { languageNames, registeredLanguages } from '../i18n/language-register.js'
import { formatRankingDistance, formatProfileDate } from '../i18n/display.js'
import { orderMail } from '../app/lib/shop/confirmation-content.js'
import type { Invoice } from '../app/lib/shop/invoices.js'

test('stored language takes precedence, unknown languages fall back to English', async () => {
  const request = new Request('https://example.org', { headers: { cookie: 'uhl_language=de', 'accept-language': 'en' } })
  assert.equal(requestLanguage(request), 'de')
  assert.equal((await communication('unknown')).locale, 'en')
})

test('localized dates, numbers, payment and free order texts', async () => {
  for (const locale of registeredLanguages) {
    const {tag} = languageNames[locale]
    const date = new Date('2027-01-02T00:00:00Z')
    assert.equal(formatProfileDate('2027-01-02', locale), date.toLocaleDateString(tag, {timeZone:'UTC'}))
    assert.equal(formatRankingDistance(1234.5, locale), new Intl.NumberFormat(tag, {minimumFractionDigits:2}).format(1234.5))
    const { messages } = await communication(locale)
    for (const totalCents of [0, 1599]) {
      const fixture = { order_id:'unique-order', snapshot: {buyer:{country:'AT',firstName:'Mia',lastName:'Test',city:'Wien',postCode:'1010'},lines:[],shippingCents:0,totalCents} } as unknown as Invoice
      const result = await orderMail(fixture, locale)
      assert.ok(result.subject.startsWith(messages.mail.order), locale)
      assert.ok(result.text.includes(totalCents ? messages.orderStatus.confirmedMessage : messages.orderStatus.freeConfirmedMessage))
      assert.doesNotMatch(result.text, /undefined|\{\w+\}/, locale)
    }
  }
})

test('withdrawal templates render all original fields, including literal punctuation', async () => {
  const { createTranslator } = await import('next-intl')
  for (const locale of registeredLanguages) {
    const { tag, messages } = await communication(locale)
    const t = createTranslator({ locale: tag, messages, namespace: 'withdrawalForm' })
    const details = { id:'receipt-123', date:'30.12.2026', name:"A. O’Neill", email:'test@example.org', reference:'ABC-778' }
    const text = t('receiptText', details)
    for (const value of Object.values(details)) assert.ok(text.includes(value), locale + ' ' + value)
  }
})
