import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultPreferences, parsePreferences, validateLocation } from '../src/shopping-preferences.ts';

test('preferences preserve leading-zero ZIPs and explicit coupon opt-in', () => {
  assert.deepEqual(parsePreferences('{"zip":"01234","coupons":true}'), { zip: '01234', radius: 5, coupons: true });
});

test('invalid storage and malformed preferences recover without enabling coupons', () => {
  for (const value of [null, 'broken', 'null', '{}', '{"zip":11201,"coupons":"true"}']) {
    assert.deepEqual(parsePreferences(value), defaultPreferences);
  }
  assert.deepEqual(parsePreferences('{"zip":"bad","coupons":true}'), { zip: '11201', radius: 5, coupons: true });
});

test('confirmed locations accept only five-digit ZIPs and supported numeric radii', () => {
  for (const radius of [1, 5, 10]) {
    const location = validateLocation('01234', radius);
    assert.deepEqual(location, { zip: '01234', radius });
    assert.deepEqual(parsePreferences(JSON.stringify({ ...location, coupons: true })), { ...location, coupons: true });
  }
  for (const zip of ['', '1234', '123456', 'abcde', ' 11201', '11201-1234']) {
    assert.throws(() => validateLocation(zip, 5), /five-digit ZIP/);
  }
  for (const radius of [0, -1, 2, 1.5, 50, NaN, Infinity, '5', null]) {
    assert.throws(() => validateLocation('11201', radius), /radius/);
    assert.equal(parsePreferences(JSON.stringify({ zip: '01234', radius })).radius, 5);
  }
});

test('legacy preferences migrate without losing ZIP or coupon choice', () => {
  const legacy = '{"zip":"90210","coupons":true}';
  assert.deepEqual(parsePreferences(legacy), { zip: '90210', radius: 5, coupons: true });
  assert.deepEqual(parsePreferences(JSON.stringify(parsePreferences(legacy))), parsePreferences(legacy));
});
