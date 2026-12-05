import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import sharp from 'sharp';
import { loadComponent, nodes, text } from './helpers/component-harness.mjs';
import { compareOffers, compareStoreIdentity } from '../src/compare-offers.ts';
import { dollars } from '../src/demo-store.ts';
import { productImagePath, PRODUCT_PLACEHOLDER } from '../src/product-images.ts';

const item = { id: 'product:1', productId: 1, name: 'Milk', size: '1 gallon', quantity: 3 };
const product = { productId: 1, name: 'Milk', brand: 'Farm', size: '1 gallon' };
const offer = (price, coupon = null) => ({ ...product, price, coupon, validUntil: null, available: true });
const store = (id, name, products) => ({ id, name, address: `${id} Main St`, distanceMeters: 1609.344, products });
function cards() {
  return loadComponent('../app/components/item-price-comparison.tsx', {
    '../../src/compare-offers': { compareStoreIdentity }, '../../src/demo-store': { dollars },
    'next/image': { default: 'img' }, '../../src/product-images': { productImagePath, PRODUCT_PLACEHOLDER },
  });
}
const button = (tree, label) => nodes(tree, node => node.type === 'button' && text(node).startsWith(label))[0];
const rows = (tree, className) => nodes(nodes(tree, node => node.props?.className === className)[0], node => node.type === 'li');
const previews = tree => rows(tree, 'top-store-offers');
const details = tree => rows(tree, 'comparison-offers');

test('grid cards show compact images/top offers; details mount on demand and unmount on close', () => {
  const harness = cards();
  const result = compareOffers([store('a', 'Market', [offer(1.15)])], [item, { ...item, id: 'product:2', productId: 2 }]);
  const section = harness.render(harness.exports.default, { result, zip: '11201', products: [product] });
  assert.match(text(section), /Compare Individual Prices/);
  const children = nodes(section, node => node.type === harness.exports.ProductComparisonCard);
  assert.equal(children.length, 2);
  let tree = harness.render(children[0].type, children[0].props);
  assert.equal(button(tree, 'Compare More Stores').props['aria-expanded'], false);
  assert.equal(previews(tree).length, 1); assert.equal(details(tree).length, 0);
  button(tree, 'Compare More Stores').props.onClick();
  tree = harness.render(children[0].type, children[0].props);
  assert.equal(details(tree).length, 1);
  const dialog = nodes(tree, node => node.type === 'dialog')[0];
  assert.equal(dialog.props['aria-labelledby'], 'individual-offers-product:1-title');
  dialog.props.onClose(); tree = harness.render(children[0].type, children[0].props);
  assert.equal(details(tree).length, 0); assert.equal(previews(tree).length, 1);
});

test('top three and expanded offers preserve price ordering, deterministic IDs, quantities and coupon opt-in', () => {
  const stores = [store('z', 'Market', [offer(1.45)]), store('b', 'Market', [offer(1.15)]), store('a', 'Market', [offer(1.15)]), store('coupon', 'Coupon', [offer(2, { price: 1, code: 'SAVE' })])];
  for (const coupons of [false, true]) {
    const harness = cards(), result = compareOffers(stores, [item], coupons);
    const props = { item, listings: result.listings, product };
    let tree = harness.render(harness.exports.ProductComparisonCard, props);
    assert.deepEqual(previews(tree).map(node => node.key), coupons ? ['coupon', 'a', 'b'] : ['a', 'b', 'z']);
    assert.doesNotMatch(text(tree), /Main St|SAVE/);
    assert.match(text(tree), /1.00 mi/); assert.match(text(tree), /Qty: 3/);
    assert.ok(text(tree).includes(coupons ? '$3.00 for 3' : '$3.45 for 3'));
    assert.equal(nodes(tree, node => node.props?.className === 'coupon-badge').length, coupons ? 1 : 0);
    button(tree, 'Compare More Stores').props.onClick(); tree = harness.render(harness.exports.ProductComparisonCard, props);
    const expanded = details(tree);
    assert.deepEqual(expanded.map(node => node.key), coupons ? ['coupon', 'a', 'b', 'z'] : ['a', 'b', 'z', 'coupon']);
    assert.ok(text(expanded[coupons ? 3 : 2]).includes(coupons ? '$1.35 more than lowest' : '$0.90 more than lowest'));
    assert.equal(text(tree).includes('Simulated coupon required: SAVE'), coupons);
  }
  assert.equal(compareOffers([...stores].reverse(), [item]).bestOffers[0].best.store.id, 'a');
});

test('unavailable listings are separate from eligible zero prices; full addresses and expiry are detailed only', () => {
  const stores = [store('missing', 'Missing', []), store('stock', 'Out of stock', [{ ...offer(1), available: false }]), store('invalid', 'Invalid', [offer(NaN)]), { ...store('free', 'Free', [{ ...offer(0), validUntil: '2027-01-01' }]), address: 'Free, 123 Main Street' }];
  const harness = cards(), result = compareOffers(stores, [item]);
  const props = { item, listings: result.listings, product };
  let tree = harness.render(harness.exports.ProductComparisonCard, props);
  assert.deepEqual(previews(tree).map(node => node.key), ['free']);
  assert.doesNotMatch(text(tree), /2027|123 Main Street/);
  button(tree, 'Compare More Stores').props.onClick(); tree = harness.render(harness.exports.ProductComparisonCard, props);
  assert.equal(details(tree).length, 1);
  assert.ok(text(details(tree)[0]).includes('$0.00 for 3'));
  assert.match(text(details(tree)[0]), /Simulated offer ends: 2027-01-01/);
  assert.match(text(tree), /123 Main Street/); assert.doesNotMatch(text(tree), /Free, 123/);
  button(tree, 'Unavailable (').props.onClick(); tree = harness.render(harness.exports.ProductComparisonCard, props);
  assert.equal(details(tree).length, 3);
  for (const row of details(tree)) { assert.match(text(row), /Unavailable/); assert.ok(!text(row).includes('$0.00')); }
  assert.equal(result.baskets.length, 1);
});

test('pagination mounts ten detailed rows plus three previews, clamps after results change and resets on reopen', () => {
  const stores = Array.from({ length: 133 }, (_, i) => store(String(i).padStart(3, '0'), 'Market', [offer(i + 1)]));
  const harness = cards(), props = { item, listings: compareOffers(stores, [item]).listings, product };
  const render = () => harness.render(harness.exports.ProductComparisonCard, props);
  let tree = render(); assert.equal(previews(tree).length, 3); assert.equal(details(tree).length, 0);
  button(tree, 'Compare More Stores').props.onClick(); tree = render();
  assert.equal(details(tree).length, 10); assert.equal(button(tree, 'Previous stores').props.disabled, true);
  for (let page = 1; page <= 13; page++) { button(tree, 'Next stores').props.onClick(); tree = render(); assert.equal(details(tree)[0].key, String(page * 10).padStart(3, '0')); }
  assert.equal(details(tree).length, 3); assert.equal(button(tree, 'Next stores').props.disabled, true);
  props.listings = props.listings.slice(0, 2); tree = render(); assert.equal(details(tree)[0].key, '000');
  nodes(tree, node => node.type === 'dialog')[0].props.onClose(); assert.equal(details(render()).length, 0);
  button(render(), 'Compare More Stores').props.onClick(); assert.match(text(render()), /Showing eligible offers 1/);
});

test('catalog images are local square WebP with license provenance and accessible image-error fallback', async () => {
  const catalog = JSON.parse(readFileSync(new URL('../src/mock-data.json', import.meta.url), 'utf8')).products;
  for (const product of catalog) {
    const path = productImagePath(product.productId); assert.notEqual(path, PRODUCT_PLACEHOLDER);
    const metadata = await sharp(readFileSync(new URL('../public' + path, import.meta.url))).metadata();
    assert.equal(metadata.format, 'webp'); assert.equal(metadata.width, 384); assert.equal(metadata.height, 384);
  }
  assert.equal(productImagePath(99999), PRODUCT_PLACEHOLDER);
  assert.match(readFileSync(new URL('../public/products/SOURCES.md', import.meta.url), 'utf8'), /CC BY-SA 4.0/);
  const harness = cards(), props = { item: { ...item, productId: -91000 }, listings: [], product };
  let tree = harness.render(harness.exports.ProductComparisonCard, props);
  const img = nodes(tree, node => node.type === 'img')[0];
  assert.equal(img.props.src, '/products/milk.webp'); assert.match(img.props.alt, /Generic illustration for Milk/);
  img.props.onError(); tree = harness.render(harness.exports.ProductComparisonCard, props);
  assert.equal(nodes(tree, node => node.type === 'img')[0].props.src, PRODUCT_PLACEHOLDER);
  assert.equal(button(tree, 'Compare More Stores').props.disabled, true);
});

test('empty list and missing-store results retain actionable no-price states and known product metadata', () => {
  const harness = cards();
  const empty = harness.render(harness.exports.default, { result: compareOffers([], []), zip: '11201', products: [] });
  assert.match(text(empty), /Your list is empty/);
  const noStores = harness.render(harness.exports.default, { result: compareOffers([], [item]), zip: '11201', products: [product] });
  assert.match(text(noStores), /No stores found/);
  const child = nodes(noStores, node => node.type === harness.exports.ProductComparisonCard)[0];
  const tree = harness.render(child.type, child.props);
  assert.match(text(tree), /Farm/); assert.match(text(tree), /1 gallon/); assert.match(text(tree), /No eligible simulated price/); assert.ok(!text(tree).includes('$0.00'));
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
  const strategy = nodes(tree, node => node.type === 'shopping-strategies')[0];
  const comparisonCards = nodes(tree, node => node.type === 'comparison-cards')[0];
  assert.equal(strategy.type, 'shopping-strategies');
  assert.equal(strategy.props.weekly, false);
  assert.equal(strategy.props.context.zip, '02108');
  assert.equal(strategy.props.context.radius, 10);
  assert.equal(comparisonCards.type, 'comparison-cards');
  assert.equal(strategy.props.result.listings[0].store.name, 'Market');
  assert.equal(comparisonCards.props.result.listings[0].store.name, 'Market');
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
