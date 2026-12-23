// Birko TASK-052: moved from the Playground's backport-smoke (CR-M263 plural and fallback, TASK-105 parseDecimal).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { I18n } from './i18n.js';
import { parseDecimal } from './parse.js';

test('CR-M263 I18n: plurals and a missing key', () => {
  const i18n = new I18n({ defaultLocale: 'en' });
  i18n.addMessages('en', { items: { one: '{count} item', other: '{count} items' } });
  assert.equal(i18n.t('items', { count: 1 }), '1 item');
  assert.equal(i18n.t('items', { count: 5 }), '5 items');
  assert.equal(i18n.t('nope.missing'), 'nope.missing', 'a missing key falls back to the key');
});

test('TASK-105 parseDecimal: both separators, and stricter than parseFloat', () => {
  assert.equal(parseDecimal('81,8'), 81.8, 'a comma');
  assert.equal(parseDecimal('81.8'), 81.8, 'a period');
  assert.equal(parseDecimal('12abc'), null, 'trailing junk (parseFloat would return 12)');
  assert.equal(parseDecimal('1.2.3'), null, 'two separators');
  assert.equal(parseDecimal(','), null, 'a lone separator');
  assert.equal(parseDecimal('   '), null, 'blank is null, not 0');
});
