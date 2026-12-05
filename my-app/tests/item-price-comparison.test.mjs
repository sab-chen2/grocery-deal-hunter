import { test } from 'node:test';
import { loadComponent, nodes, text } from './helpers/component-harness.mjs';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { compareOffers, compareStoreIdentity } from '../src/compare-offers.ts';
import { dollars } from '../src/demo-store.ts';

const require = createRequire(import.meta.url);
const jsx = require('react/jsx-runtime');

const item = { id: 'product:1', productId: 1, name: 'Milk', size: '1 gallon', quantity: 3 };
const product = { productId: 1, name: 'Milk', brand: 'Farm', size: '1 gallon' };
const offer = (price, coupon = null) => ({ ...product, price, coupon, validUntil: null, available: true });
const store = (id, name, products) => ({ id, name, address: `${id} Main St`, distanceMeters: 1609.344, products });
function cards() {
  return loadComponent('../app/components/item-price-comparison.tsx', {
    '../../src/compare-offers': { compareStoreIdentity }, '../../src/demo-store': { dollars },
  });
}

test('cards expand and collapse independently, first card starts open, collapsed content is unmounted', () => {
  const harness = cards();
  const result = compareOffers([], [item, { ...item, id: 'product:2', productId: 2 }]);
  const section = harness.render(harness.exports.default, { result, zip: '11201', products: [product] });
  const children = nodes(section, node => node.type === harness.exports.ProductComparisonCard);
  assert.equal(children.length, 2);
  assert.deepEqual(children.map(node => node.props.initiallyOpen), [true, false]);
  const props = children[1].props;
  let tree = harness.render(harness.exports.ProductComparisonCard, props);
  assert.equal(tree.props.open, false);
  assert.equal(nodes(tree, node => node.props?.className === 'comparison-card-body').length, 0);
  tree.props.onToggle({ currentTarget: { open: true } });
  tree = harness.render(harness.exports.ProductComparisonCard, props);
  assert.equal(tree.props.open, true);
  assert.match(text(tree), /Missing prices are not included/);
  tree.props.onToggle({ currentTarget: { open: false } });
  assert.equal(harness.render(harness.exports.ProductComparisonCard, props).props.open, false);
});

test('eligible price order, store ID ties, integer quantity differences and coupon opt-in stay consistent', () => {
  const stores = [store('z', 'Market', [offer(1.45)]), store('b', 'Market', [offer(1.15)]), store('a', 'Market', [offer(1.15)]), store('coupon', 'Coupon', [offer(2, { price: 1, code: 'SAVE' })])];
  for (const coupons of [false, true]) {
    const result = compareOffers(stores, [item], coupons);
    const harness = cards();
    const tree = harness.render(harness.exports.ProductComparisonCard, { item, listings: result.listings, product, initiallyOpen: true });
    const rows = nodes(tree, node => node.type === 'li');
    assert.deepEqual(rows.map(node => node.key), coupons ? ['coupon', 'a', 'b', 'z'] : ['a', 'b', 'z', 'coupon']);
    assert.equal(result.bestOffers[0].best.store.id, coupons ? 'coupon' : 'a');
    assert.match(text(rows[coupons ? 3 : 2]), coupons ? /\$1.35 more than lowest/ : /\$0.90 more than lowest/);
    assert.match(text(tree), /1.00 miles away/);
    assert.match(text(tree), /Farm · 1 gallon · Qty: 3/);
    assert.match(text(tree), coupons ? /\$3.00 for 3/ : /\$3.45 for 3/);
    assert.equal(text(tree).includes('Simulated coupon required: SAVE'), coupons);
  }
  const reversed = compareOffers([...stores].reverse(), [item]);
  assert.equal(reversed.bestOffers[0].best.store.id, 'a');
});

test('missing and unavailable offers are distinct from legitimate zero prices, with known expiry only', () => {
  const stores = [store('missing', 'Missing', []), store('stock', 'Out of stock', [{ ...offer(1), available: false }]), store('invalid', 'Invalid', [offer(NaN)]), store('free', 'Free', [{ ...offer(0), validUntil: '2027-01-01' }])];
  const result = compareOffers(stores, [item]);
  const harness = cards();
  const tree = harness.render(harness.exports.ProductComparisonCard, { item, listings: result.listings, product, initiallyOpen: true });
  const rows = nodes(tree, node => node.type === 'li');
  assert.equal(rows[0].key, 'free');
  assert.match(text(rows[0]), /\$0.00 for 3/);
  assert.match(text(rows[0]), /Simulated offer ends: 2027-01-01/);
  for (const row of rows.slice(1)) { assert.match(text(row), /Unavailable/); assert.doesNotMatch(text(row), /\$0.00/); }
  assert.equal(result.baskets.length, 1);
});

test('pagination bounds mounted rows to ten, preserves collapse state, and clamps on changed results', () => {
  const stores = Array.from({ length: 133 }, (_, index) => store(String(index).padStart(3, '0'), 'Market', [offer(index + 1)]));
  const props = { item, listings: compareOffers(stores, [item]).listings, product, initiallyOpen: true };
  const harness = cards();
  const render = () => harness.render(harness.exports.ProductComparisonCard, props);
  let tree = render();
  assert.equal(nodes(tree, node => node.type === 'li').length, 10);
  assert.equal(nodes(tree, node => node.type === 'button')[0].props.disabled, true);
  for (let page = 1; page <= 13; page++) {
    nodes(tree, node => node.type === 'button')[1].props.onClick(); tree = render();
    assert.equal(nodes(tree, node => node.type === 'li')[0].key, String(page * 10).padStart(3, '0'));
  }
  assert.equal(nodes(tree, node => node.type === 'li').length, 3);
  assert.equal(nodes(tree, node => node.type === 'button')[1].props.disabled, true);
  tree.props.onToggle({ currentTarget: { open: false } });
  assert.equal(nodes(render(), node => node.type === 'li').length, 0);
  tree.props.onToggle({ currentTarget: { open: true } });
  props.listings = props.listings.slice(0, 2);
  assert.match(text(render()), /Showing stores 1–2 of 2/);
});

test('empty and no-store results show actionable messages without fabricated prices', () => {
  const harness = cards();
  const empty = harness.render(harness.exports.default, { result: compareOffers([], []), zip: '11201', products: [] });
  assert.match(text(empty), /Your list is empty/);
  const noStores = harness.render(harness.exports.default, { result: compareOffers([], [item]), zip: '11201', products: [product] });
  assert.match(text(noStores), /No stores found/);
  const child = nodes(noStores, node => node.type === harness.exports.ProductComparisonCard)[0];
  const tree = harness.render(child.type, child.props);
  assert.match(text(tree), /Farm · 1 gallon/);
  assert.match(text(tree), /No eligible simulated price/);
  assert.doesNotMatch(text(tree), /\$0.00/);
});

test('comparison shell keeps Edit list ZIP, preferences, strategy order, loading, error and retry behavior', () => {
  let preferences = { loaded: true, zip: '11201', radius: 10, coupons: true, canSave: true, update() {} };
  const Component = () => null;
  const harness = loadComponent('../app/components/store-explorer.tsx', {
    './use-shopping-preferences': { useShoppingPreferences: () => preferences },
    'next/link': { default: 'a' }, 'next/navigation': { useRouter: () => ({ push() {} }) },
    './use-shopping-list': { useShoppingList: () => ({ items: [item], count: 3 }) },
    './shopping-list-panel': { default: Component },
    './item-price-comparison': { default: 'comparison-cards' },
    './shopping-strategies': { default: 'shopping-strategies' },
    './use-shopping-plan': { useShoppingPlan: () => ({ confirmed: null, canSave: true }) },
    '@/src/demo-store': { dollars }, '@/src/compare-offers': { compareOffers },
    '@/src/shopping-preferences': { resolveZip: (url, saved) => url || saved, validateLocation() {} },
    '@/src/comparison-prerequisites': { comparisonIssue: () => null },
  }, 'module.exports.Explorer = Explorer;');
  const props = { comparison: true, initialZip: '02108' };
  const state = status => ['02108', 10, '', [store('a', 'Market', [offer(1)])], [product], null, 'Pricing unavailable', status, 0, '', '', '', null, 'simulated-v1'];
  let tree = harness.render(harness.exports.Explorer, props, state('ready'));
  assert.equal(nodes(tree, node => text(node) === 'Edit list ↗')[0].props.href, '/?zip=02108');
  assert.match(text(tree), /Confirmed ZIP: 02108.*Preferred radius: 10/);
  assert.equal(nodes(tree, node => node.type === 'input' && node.props.type === 'checkbox')[0].props.checked, true);
  const children = nodes(tree, node => node.props?.className === 'shop-main')[0].props.children.flat(Infinity).filter(Boolean);
  const comparisonBlock = children.find(node => node.type === jsx.Fragment);
  const strategyChildren = comparisonBlock.props.children;
  assert.equal(strategyChildren[0].type, 'shopping-strategies');
  assert.equal(strategyChildren[0].props.weekly, false);
  assert.equal(strategyChildren[0].props.context.zip, '02108');
  assert.equal(strategyChildren[0].props.context.radius, 10);
  assert.equal(strategyChildren.at(-1).type, 'comparison-cards');
  assert.equal(strategyChildren[0].props.result.listings[0].store.name, 'Market');
  assert.equal(strategyChildren.at(-1).props.result.listings[0].store.name, 'Market');
  for (const comparison of [false, true]) {
    const ready = state('ready');
    ready[5] = { truncated: true, omitted: 2 };
    tree = harness.render(harness.exports.Explorer, { ...props, comparison }, ready);
    assert.doesNotMatch(text(tree), /Grocery stores near|stores found/);
    assert.equal(nodes(tree, node => /nearby-store/.test(node.props?.className || '')).length, 0);
    assert.equal(nodes(tree, node => node.type === 'a' && node.props.href === 'https://www.geoapify.com/').length, 1);
    assert.equal(nodes(tree, node => node.type === 'a' && node.props.href === 'https://www.openstreetmap.org/copyright').length, 1);
    assert.match(text(tree), /All prices, discounts, and availability are simulated/);
    assert.match(text(tree), /limited set of results/);
    assert.match(text(tree), /2 incomplete store listings omitted/);
    if (!comparison) assert.doesNotMatch(text(tree), /Market|a Main St/);
    const noStores = state('ready'); noStores[3] = [];
    tree = harness.render(harness.exports.Explorer, { ...props, comparison }, noStores);
    assert.match(text(tree), /No complete grocery store locations were found within 10 miles of ZIP 02108/);
  }
  tree = harness.render(harness.exports.Explorer, props, state('loading'));
  assert.match(text(tree), /Checking the shelves/);
  assert.match(text(tree), /Finding nearby grocery stores and simulated prices in 02108, within 10 miles/);
  assert.equal(nodes(tree, node => node.type === 'comparison-cards').length, 0);
  tree = harness.render(harness.exports.Explorer, props, state('error'));
  assert.match(text(tree), /Pricing unavailable/);
  assert.equal(nodes(tree, node => node.props?.role === 'alert').length, 1);
  nodes(tree, node => node.type === 'button' && text(node) === 'Try again')[0].props.onClick();
  assert.match(text(harness.render(harness.exports.Explorer, props)), /Checking the shelves/);
  preferences = { ...preferences, loaded: false };
  assert.match(text(harness.render(harness.exports.default, {})), /Loading your shopping preferences/);
});
