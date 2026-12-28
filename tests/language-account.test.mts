import test from 'node:test'
import assert from 'node:assert/strict'
import { accountLanguage } from '../i18n/account-language.js'

test('existing preferences precede registration and browser hints', () => {
  assert.equal(accountLanguage({ uhl_language:'en', locale:'de' },'de'), 'en')
  assert.equal(accountLanguage({ uhl_language:'legacy' },'en'), null)
  assert.equal(accountLanguage({ preferred_language:'de-DE' },'en'), 'de')
  assert.equal(accountLanguage({ locale:'de_AT' },'en'), 'de')
  assert.equal(accountLanguage({},'en'), 'en')
  assert.equal(accountLanguage({ uhl_language:'de' },'de','en'), 'en')
})
