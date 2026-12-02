import assert from 'node:assert/strict'
import test from 'node:test'
import { readWebLocaleFromCookieString } from '@/lib/i18n/read-web-locale-cookie'

test('later locale cookie wins, including a switch back to Vietnamese', () => {
  assert.equal(
    readWebLocaleFromCookieString('app_web_locale=en; app_web_locale=vi'),
    'vi'
  )
  assert.equal(
    readWebLocaleFromCookieString('nanoai_locale=zh; app_web_locale=ja; app_web_locale=vi'),
    'vi'
  )
  assert.equal(readWebLocaleFromCookieString('app_web_locale=en'), 'en')
  assert.equal(readWebLocaleFromCookieString(''), 'vi')
})
