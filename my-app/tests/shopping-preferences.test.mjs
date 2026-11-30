import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultPreferences, parsePreferences } from '../src/shopping-preferences.ts';

test('preferences preserve leading-zero ZIPs and explicit coupon opt-in', () => {
  assert.deepEqual(parsePreferences('{"zip":"01234","coupons":true}'), { zip: '01234', coupons: true });
});

test('invalid storage and malformed preferences recover without enabling coupons', () => {
  for (const value of [null, 'broken', 'null', '{}', '{"zip":11201,"coupons":"true"}']) {
    assert.deepEqual(parsePreferences(value), defaultPreferences);
  }
  assert.deepEqual(parsePreferences('{"zip":"bad","coupons":true}'), { zip: '11201', coupons: true });
});
