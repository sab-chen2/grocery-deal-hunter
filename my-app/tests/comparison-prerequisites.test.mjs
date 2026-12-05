import { test } from 'node:test';
import assert from 'node:assert/strict';
import { comparisonIssue } from '../src/comparison-prerequisites.ts';
import { resolveZip, parsePreferences } from '../src/shopping-preferences.ts';
import { addShoppingItem, parseShoppingList } from '../src/shopping-list.ts';
import { mockStores } from '../src/mock-stores.ts';
import { compareOffers } from '../src/compare-offers.ts';

const items = addShoppingItem([], 'Milk', 2, { productId: -91000, size: '1 gallon' });

test('comparison requires nonempty matched products and valid quantities', () => {
  assert.match(comparisonIssue([], '11201'), /Add/);
  assert.match(comparisonIssue([{ id: 'custom:x', name: 'x', quantity: 1 }], '11201'), /product and size/);
  for (const quantity of [0, -1, 1.5, NaN, Infinity, 1000]) {
    assert.match(comparisonIssue([{ ...items[0], quantity }], '11201'), /quantities/);
  }
  for (const quantity of [1, 999]) assert.equal(comparisonIssue([{ ...items[0], quantity }], '11201'), null);
  for (const productId of [NaN, Infinity, 1.5]) {
    assert.match(comparisonIssue([{ ...items[0], productId }], '11201'), /product and size/);
  }
});

test('invalid applied ZIP and unapplied location changes block comparison', () => {
  for (const zip of ['', '1234', 'abcde', '123456', ' 11201']) assert.match(comparisonIssue(items, zip), /ZIP/);
  assert.match(comparisonIssue(items, '11201', true), /Apply or cancel/);
  assert.equal(comparisonIssue(items, '01234', false), null);
});

test('location precedence is URL, saved preference, then default, preserving leading zeros', () => {
  assert.equal(resolveZip('01234', '90210'), '01234');
  for (const url of [undefined, null, '', 'bad', ['11201', '01234']]) {
    assert.equal(resolveZip(url, '90210'), '90210');
  }
  for (const saved of [undefined, null, '', 'bad', 11201]) assert.equal(resolveZip(undefined, saved), '11201');
});

test('restored list and confirmed preferences feed existing comparison totals', () => {
  const restored = parseShoppingList(JSON.stringify(items));
  const preferences = parsePreferences('{"zip":"11201","radius":10,"coupons":true}');
  assert.equal(comparisonIssue(restored, preferences.zip), null);
  const stores = mockStores.filter(store => store.zipCode === preferences.zip);
  const result = compareOffers(stores, restored, preferences.coupons);
  assert.equal(result.baskets.length, 3);
  assert.deepEqual(restored, items);
  assert.equal(preferences.radius, 10);
  assert.deepEqual(result.baskets.map(basket => basket.total), compareOffers(stores, items, true).baskets.map(basket => basket.total));
});
