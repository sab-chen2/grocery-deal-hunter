import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compareOffers } from '../src/compare-offers.ts';
import * as plans from '../src/shopping-plan.ts';
import * as list from '../src/shopping-list.ts';
import * as preferences from '../src/shopping-preferences.ts';
import { dollars } from '../src/demo-store.ts';
import { comparisonIssue } from '../src/comparison-prerequisites.ts';
import { loadComponent, nodes, text } from './helpers/component-harness.mjs';

const item = (id, quantity = 1) => ({ id: `product:${id}`, productId: id, name: `Item ${id}`, size: '1 pack', quantity });
const offer = (id, price, coupon = null) => ({ productId: id, name: `Item ${id}`, size: '1 pack', brand: 'Brand', price, coupon, available: true, validUntil: null });
const store = (id, products, distanceMeters = 100) => ({ id, name: 'Same chain', address: `${id} Main St`, latitude: 40, longitude: -74, distanceMeters, products });
const items = [item(1, 3), item(2)];
const context = { zip: '02108', radius: 5, coupons: false, datasetVersion: 'simulated-v1', items };
const stores = [store('geo:a', [offer(1, 1.15), offer(2, 2)]), store('geo:b', [offer(1, 1.45), offer(2, 1.5)]), store('geo:partial', [offer(1, 0.5)])];
const result = compareOffers(stores, items);
const draft = plans.reviewShoppingPlan(result, 'split');
const confirmed = plans.confirmShoppingPlan(draft, context, '2026-12-04T12:00:00Z');

test('complete baskets retain exact ranking; partial and unavailable offers have explicit coverage, missing items and subtotals', () => {
  assert.deepEqual(result.baskets.map(basket => [basket.store.id, basket.total]), [['geo:a', 545], ['geo:b', 585]]);
  assert.equal(result.incompleteBaskets.length, 1);
  assert.equal(result.incompleteBaskets[0].total, 150);
  assert.deepEqual(result.incompleteBaskets[0].missingItems, [item(2)]);
  assert.deepEqual(plans.reviewShoppingPlan(result, 'one-store').stores.map(group => group.id), ['geo:a']);
  const partial = plans.reviewShoppingPlan(result, 'one-store', 'geo:partial');
  assert.equal(partial.coveredProducts, 1);
  assert.equal(partial.requestedProducts, 2);
  assert.equal(partial.partialSubtotalCents, 150);
  assert.equal(partial.totalCents, null);
  assert.equal(partial.complete, false);
  assert.equal(partial.savingsCents, null);
  assert.throws(() => plans.confirmShoppingPlan(partial, context), /Only complete plans/);
  const unavailable = compareOffers([store('geo:x', [{ ...offer(1, 0), available: false }])], [item(1)]);
  assert.equal(unavailable.baskets.length, 0);
  assert.equal(unavailable.incompleteBaskets[0].total, 0);
  assert.equal(plans.reviewShoppingPlan(unavailable, 'split').totalCents, null);
});

test('split assignments resolve forced products before equal-price products and reuse physical IDs without increasing total', () => {
  const source = [store('geo:a', [offer(1, 1)], 1), store('geo:z', [offer(1, 1), offer(2, 2)], 500)];
  const result = compareOffers(source, [item(1), item(2)]);
  assert.equal(result.bestOffers[0].best.store.id, 'geo:a');
  assert.deepEqual(result.splitOffers.map(line => line.best.store.id), ['geo:z', 'geo:z']);
  const review = plans.reviewShoppingPlan(result, 'split');
  assert.equal(review.stopCount, 1);
  assert.equal(review.totalCents, result.splitTotal);
  assert.equal(review.totalCents, 300);
  const reversed = compareOffers([...source].reverse(), [item(2), item(1)]);
  assert.deepEqual(reversed.splitOffers.map(line => line.best.store.id), ['geo:z', 'geo:z']);
  const cheaper = compareOffers([source[0], store('geo:z', [offer(1, 1.01), offer(2, 2)], 500)], [item(1), item(2)]);
  assert.equal(plans.reviewShoppingPlan(cheaper, 'split').stopCount, 2);
  assert.equal(cheaper.splitTotal, 300);
});

test('unused equal-price stores sort by distance then stable ID; same names do not merge physical stops', () => {
  const result = compareOffers([store('geo:z', [offer(1, 1)], 200), store('geo:b', [offer(1, 1)], 10), store('geo:a', [offer(1, 1)], 10), store('geo:other', [offer(2, 2)], 50)], [item(1), item(2)]);
  assert.equal(result.splitOffers[0].best.store.id, 'geo:a');
  assert.equal(plans.reviewShoppingPlan(result, 'split').stopCount, 2);
  assert.deepEqual(plans.reviewShoppingPlan(result, 'split').stores.map(group => group.id), ['geo:a', 'geo:other']);
});

test('coupon preference, exact cents, legitimate zero prices and valid complete-baseline savings are preserved', () => {
  assert.equal(draft.totalCents, 300);
  assert.equal(draft.baselineCents, 545);
  assert.equal(draft.savingsCents, 245);
  assert.deepEqual(draft.stores.map(store => store.subtotalCents), [150, 150]);
  const source = [store('geo:a', [offer(1, 1.15, { price: 0.85, code: 'SAVE' })])];
  const plain = plans.reviewShoppingPlan(compareOffers(source, [item(1, 3)]), 'split');
  const coupon = plans.reviewShoppingPlan(compareOffers(source, [item(1, 3)], true), 'split');
  assert.equal(plain.totalCents, 345);
  assert.equal(coupon.totalCents, 255);
  assert.equal(coupon.stores[0].lines[0].unitCents, 85);
  assert.equal(coupon.stores[0].lines[0].couponCode, 'SAVE');
  assert.equal(coupon.stores[0].lines[0].couponRequired, true);
  assert.equal(plain.stores[0].lines[0].couponRequired, false);
  const noBaseline = plans.reviewShoppingPlan(compareOffers([store('geo:a', [offer(1, 0)]), store('geo:b', [offer(2, 2)])], [item(1), item(2)]), 'split');
  assert.equal(noBaseline.complete, true);
  assert.equal(noBaseline.totalCents, 200);
  assert.equal(noBaseline.savingsCents, null);
  const higher = plans.reviewShoppingPlan(result, 'one-store', 'geo:b');
  assert.equal(higher.savingsCents, -40);
});

test('confirmed plan round-trips quantities, store assignments, prices, context, dataset and timestamp', () => {
  assert.deepEqual(plans.readConfirmedPlan(JSON.stringify(confirmed), context), confirmed);
  assert.equal(confirmed.confirmedAt, '2026-12-04T12:00:00Z');
  assert.equal(confirmed.context.zip, '02108');
  assert.equal(confirmed.context.datasetVersion, 'simulated-v1');
  assert.equal(confirmed.stores[0].address, 'geo:b Main St');
  assert.equal(confirmed.stores[1].lines[0].quantity, 3);
  assert.equal(confirmed.stores[1].lines[0].unitCents, 50);
  const oneStore = plans.confirmShoppingPlan(plans.reviewShoppingPlan(result, 'one-store'), context);
  assert.equal(oneStore.strategy, 'one-store');
  assert.equal(oneStore.stopCount, 1);
  assert.equal(plans.readConfirmedPlan(JSON.stringify(oneStore), context).totalCents, 545);
});

test('every applied comparison input invalidates a plan; item order and unconfirmed draft fields do not', () => {
  for (const change of [{ zip: '11201' }, { radius: 10 }, { coupons: true }, { datasetVersion: 'simulated-v2' }, { items: [item(1, 2), item(2)] }, { items: [item(1, 3)] }, { items: [item(1, 3), item(3)] }]) {
    assert.equal(plans.readConfirmedPlan(JSON.stringify(confirmed), { ...context, ...change }), null, JSON.stringify(change));
  }
  assert.ok(plans.readConfirmedPlan(JSON.stringify(confirmed), { ...context, items: [...items].reverse(), draftZip: '99999', draftRadius: 10 }));
  assert.equal(plans.readConfirmedPlan(JSON.stringify(confirmed), { ...context, datasetVersion: '' }), null);
});

test('corrupt, duplicate, inconsistent, incomplete, expired and unsupported saved plans fail closed', () => {
  for (const raw of [null, '', '{}', 'oops', 'null']) assert.equal(plans.readConfirmedPlan(raw, context), null);
  for (const change of [plan => { plan.version = 2; }, plan => { plan.complete = false; }, plan => { plan.totalCents++; }, plan => { plan.stores[0].subtotalCents++; }, plan => { plan.stores[0].lines[0].unitCents++; }, plan => { plan.stores[0].lines[0].couponRequired = true; }, plan => { plan.stores[0].id = plan.stores[1].id; }, plan => { plan.stores[0].lines = []; }, plan => { plan.missingProducts = [item(99)]; }, plan => { plan.stopCount = 1; }, plan => { plan.savingsCents = 999; }, plan => { plan.confirmedAt = 'bad'; }, plan => { plan.stores[0].lines[0].validUntil = '2020-01-01'; }]) {
    const plan = structuredClone(confirmed); change(plan);
    assert.equal(plans.readConfirmedPlan(JSON.stringify(plan), context), null);
  }
});

function storageEnvironment() {
  const data = new Map(), events = new Map();
  return { data, events,
    localStorage: { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value), removeItem: key => data.delete(key) },
    window: { addEventListener: (name, callback) => { const callbacks = events.get(name) || new Set(); callbacks.add(callback); events.set(name, callbacks); }, removeEventListener: (name, callback) => events.get(name)?.delete(callback) },
    emit(event) { for (const callback of events.get('storage') || []) callback(event); },
  };
}
function planHook(environment) {
  return loadComponent('../app/components/use-shopping-plan.ts', { '../../src/shopping-plan': plans, '../../src/shopping-list': list, '../../src/shopping-preferences': preferences }, '', environment);
}

test('browser plan store survives fresh hook instances/navigation and synchronizes confirmations and applied edits across tabs', () => {
  const env = storageEnvironment();
  const first = planHook(env), render = () => first.render(first.exports.useShoppingPlan, context);
  render().save(confirmed);
  assert.equal(render().confirmed.totalCents, 300);
  const refreshed = planHook(env);
  assert.equal(refreshed.render(refreshed.exports.useShoppingPlan, context).confirmed.inputKey, confirmed.inputKey);
  // Initial/no-op preference writes and list reorder do not invalidate another tab's plan.
  env.emit({ key: preferences.PREFERENCES_KEY, oldValue: JSON.stringify(context), newValue: JSON.stringify(context) });
  env.emit({ key: list.SHOPPING_LIST_KEY, oldValue: JSON.stringify(items), newValue: JSON.stringify([...items].reverse()) });
  assert.ok(render().confirmed);
  const newer = { ...confirmed, confirmedAt: '2026-12-04T13:00:00Z' };
  env.data.set(plans.SHOPPING_PLAN_KEY, JSON.stringify(newer));
  env.emit({ key: plans.SHOPPING_PLAN_KEY });
  assert.equal(render().confirmed.confirmedAt, newer.confirmedAt);
  env.emit({ key: list.SHOPPING_LIST_KEY, oldValue: JSON.stringify(items), newValue: JSON.stringify([item(1, 4), item(2)]) });
  assert.equal(render().confirmed, null);
  assert.equal(env.data.has(plans.SHOPPING_PLAN_KEY), false);
  assert.equal(refreshed.render(refreshed.exports.useShoppingPlan, context).confirmed, null);
  render().save(confirmed);
  env.emit({ key: preferences.PREFERENCES_KEY, oldValue: JSON.stringify(context), newValue: JSON.stringify({ ...context, coupons: true }) });
  assert.equal(render().confirmed, null);
  first.dispose(); refreshed.dispose();
});

test('comparison restores confirmed strategy and keeps draft ZIP/radius outside plan context until applied', () => {
  let currentConfirmed = confirmed, observedContext;
  const prefs = { ...context, loaded: true, canSave: true, update() {} };
  const Component = () => null;
  const hook = loadComponent('../app/components/store-explorer.tsx', {
    './use-shopping-preferences': { useShoppingPreferences: () => prefs },
    'next/link': { default: 'a' }, 'next/navigation': { useRouter: () => ({ push() {} }) },
    './use-shopping-list': { useShoppingList: () => ({ items, count: 4 }) },
    './shopping-list-panel': { default: Component },
    './item-price-comparison': { default: 'comparison-cards' }, './shopping-strategies': { default: 'strategies' },
    './use-shopping-plan': { useShoppingPlan: value => { observedContext = value; return { confirmed: currentConfirmed, canSave: true, save() {} }; } },
    '@/src/demo-store': { dollars }, '@/src/compare-offers': { compareOffers },
    '@/src/shopping-preferences': preferences, '@/src/comparison-prerequisites': { comparisonIssue },
  }, 'module.exports.Explorer = Explorer;');
  const initial = [context.zip, context.radius, '', stores, [], null, '', 'ready', 0, '', '', '', null, context.datasetVersion];
  let tree = hook.render(hook.exports.Explorer, { comparison: true, initialZip: context.zip }, [...initial]);
  assert.equal(nodes(tree, node => node.type === 'strategies')[0].props.weekly, true);
  assert.deepEqual(observedContext, context);
  nodes(tree, node => node.type === 'input' && node.props.id === 'zip')[0].props.onChange({ target: { value: '99999' } });
  nodes(tree, node => node.type === 'select' && node.props.id === 'radius')[0].props.onChange({ target: { value: '10' } });
  tree = hook.render(hook.exports.Explorer, { comparison: true, initialZip: context.zip });
  assert.deepEqual(observedContext, context);
  assert.match(text(tree), /confirmed plan is still saved for the applied location/);
  assert.equal(nodes(tree, node => node.type === 'strategies').length, 0);
  currentConfirmed = null;
  tree = hook.render(hook.exports.Explorer, { comparison: true, initialZip: context.zip }, [...initial]);
  assert.equal(nodes(tree, node => node.type === 'strategies')[0].props.weekly, false);
});

test('stale dataset/context is hidden immediately and removed on effect, while unknown dataset waits for validation', () => {
  const env = storageEnvironment(); env.data.set(plans.SHOPPING_PLAN_KEY, JSON.stringify(confirmed));
  const hook = planHook(env);
  assert.equal(hook.render(hook.exports.useShoppingPlan, null).confirmed, null);
  hook.flushEffects(); assert.equal(env.data.has(plans.SHOPPING_PLAN_KEY), true);
  assert.equal(hook.render(hook.exports.useShoppingPlan, { ...context, datasetVersion: 'simulated-v2' }).confirmed, null);
  hook.flushEffects(); assert.equal(env.data.has(plans.SHOPPING_PLAN_KEY), false);
  assert.equal(hook.render(hook.exports.useShoppingPlan, context).confirmed, null);
});

test('storage failures keep explicit session-only confirmation and invalidation rather than reporting durable persistence', () => {
  const env = storageEnvironment();
  env.localStorage.setItem = () => { throw Error('storage blocked'); };
  env.localStorage.removeItem = () => { throw Error('storage blocked'); };
  const hook = planHook(env), render = () => hook.render(hook.exports.useShoppingPlan, context);
  render().save(confirmed);
  assert.equal(render().canSave, false);
  assert.ok(render().confirmed);
  hook.exports.invalidateShoppingPlan();
  assert.equal(render().confirmed, null);
});

test('list and preference mutation paths invalidate only actual applied changes, even away from comparison', () => {
  const env = storageEnvironment(); env.window.localStorage = env.localStorage;
  env.data.set(list.SHOPPING_LIST_KEY, JSON.stringify(items)); env.data.set(preferences.PREFERENCES_KEY, JSON.stringify(context));
  let invalidations = 0;
  const invalidateShoppingPlan = () => { invalidations++; };
  const listHook = loadComponent('../app/components/use-shopping-list.ts', { '@/src/shopping-list': list, '@/src/shopping-plan': plans, './use-shopping-plan': { invalidateShoppingPlan } }, '', env);
  const getList = () => listHook.render(listHook.exports.useShoppingList);
  getList().setQuantity('product:1', 3); assert.equal(invalidations, 0);
  getList().setQuantity('product:1', 4); assert.equal(invalidations, 1);
  getList().setQuantity('product:1', 3); assert.equal(invalidations, 2);
  getList().removeItem('product:2'); assert.equal(invalidations, 3);
  const prefHook = loadComponent('../app/components/use-shopping-preferences.ts', { '@/src/shopping-preferences': preferences, './use-shopping-plan': { invalidateShoppingPlan } }, '', env);
  const getPrefs = () => prefHook.render(prefHook.exports.useShoppingPreferences);
  getPrefs().update({ zip: '02108', radius: 5, coupons: false }); assert.equal(invalidations, 3);
  getPrefs().update({ radius: 10 }); assert.equal(invalidations, 4);
  getPrefs().update({ coupons: true }); assert.equal(invalidations, 5);
  getPrefs().update({ zip: '11201' }); assert.equal(invalidations, 6);
});

function strategies() {
  return loadComponent('../app/components/shopping-strategies.tsx', { '../../src/demo-store': { dollars }, '../../src/shopping-plan': plans });
}
const strategyProps = { result, context, weekly: false, onStrategyChange() {}, confirmed: null, onConfirm() {}, canSave: true, disabled: false };

test('strategy UI preserves One Store default, supports both strategy buttons, store review and Use This Plan confirmation', () => {
  const hook = strategies(); let chosen, saved;
  const props = { ...strategyProps, onStrategyChange: value => { chosen = value; }, onConfirm: value => { saved = value; } };
  let tree = hook.render(hook.exports.default, props);
  const buttons = nodes(tree, node => node.type === 'button');
  assert.equal(buttons[0].props['aria-pressed'], true);
  assert.equal(buttons[1].props['aria-pressed'], false);
  buttons[1].props.onClick(); assert.equal(chosen, true);
  assert.equal(nodes(tree, node => node.type === 'select').length, 0);
  assert.doesNotMatch(text(tree), /One Store location/);
  assert.deepEqual(nodes(tree, node => node.type === 'input' && node.props.type === 'radio').map(node => [node.props.value, node.props.checked]), [['geo:a', true], ['geo:b', false]]);
  assert.equal(nodes(tree, node => node.type === 'article' && node.props.className?.includes('selected-basket'))[0].key, 'geo:a');
  const initialExpansion = nodes(tree, node => node.type === 'details').map(node => node.props.open);
  assert.deepEqual(initialExpansion, [true, false]);
  assert.equal(nodes(tree, node => node.type === 'label').flatMap(label => nodes(label, node => node.type === 'details')).length, 0);
  buttons.find(button => text(button) === 'Use This Plan').props.onClick();
  assert.equal(saved.strategy, 'one-store'); assert.equal(saved.totalCents, 545);
  nodes(tree, node => node.type === 'input' && node.props.value === 'geo:b')[0].props.onChange();
  tree = hook.render(hook.exports.default, props);
  assert.deepEqual(nodes(tree, node => node.type === 'input' && node.props.type === 'radio').map(node => node.props.checked), [false, true]);
  assert.deepEqual(nodes(tree, node => node.type === 'details').map(node => node.props.open), initialExpansion);
  const review = nodes(tree, node => node.props?.className === 'plan-review')[0];
  assert.match(text(review), /geo:b Main St/);
  assert.doesNotMatch(text(review), /geo:a Main St/);
  nodes(tree, node => node.type === 'button' && text(node) === 'Use This Plan')[0].props.onClick();
  assert.equal(saved.stores[0].id, 'geo:b'); assert.equal(saved.totalCents, 585);
  props.weekly = true; tree = hook.render(hook.exports.default, props);
  nodes(tree, node => node.type === 'button' && text(node) === 'Use This Plan')[0].props.onClick();
  assert.equal(saved.strategy, 'split'); assert.equal(saved.stopCount, 2);
  assert.match(text(tree), /Simulated prices, discounts and availability/);
  assert.match(text(tree), /geo:partial Main St/);
});

test('incomplete-only results never select a store; coverage remains separate and confirmation stays disabled', () => {
  const hook = strategies();
  const incomplete = compareOffers([stores[2]], items);
  assert.equal(plans.reviewShoppingPlan(incomplete, 'one-store').stores.length, 0);
  let tree = hook.render(hook.exports.default, { ...strategyProps, result: incomplete });
  assert.equal(nodes(tree, node => node.type === 'input' && node.props.type === 'radio').length, 0);
  assert.equal(nodes(tree, node => node.type === 'button' && text(node) === 'Use This Plan')[0].props.disabled, true);
  assert.match(text(tree), /No complete basket is selected/);
  const summary = nodes(tree, node => node.props?.className === 'plan-review')[0];
  assert.match(text(summary), /Total unavailable/);
  assert.match(text(summary), /Partial subtotal/);
  assert.doesNotMatch(text(summary), /Save |Savings unavailable/);
  const incompleteNode = nodes(tree, node => node.type === hook.exports.IncompleteBaskets)[0];
  const partialHarness = strategies();
  const partialTree = partialHarness.render(partialHarness.exports.IncompleteBaskets, incompleteNode.props);
  assert.match(text(partialTree), /1\/2 products.*Partial subtotal \$1.50/);
  assert.match(text(partialTree), /Missing: Item 2/);
  assert.equal(nodes(partialTree, node => node.type === 'input' || node.props?.onSelect).length, 0);
  tree = hook.render(hook.exports.default, { ...strategyProps, weekly: true, disabled: true, confirmed });
  assert.match(text(tree), /previously confirmed plan remains tied to the applied location/);
  assert.equal(nodes(tree, node => node.type === 'button' && text(node) === 'Use This Plan')[0].props.disabled, true);
});

test('compact summary hides duplicate details but confirms the complete coupon-aware plan contract', () => {
  const ctx = { ...context, coupons: true };
  const source = [{ ...store('geo:a', [offer(1, 1.15, { price: 0.85, code: 'SAVE' }), offer(2, 2)]), address: 'Same chain, 123 Main St, Brooklyn, NY, 11201' }];
  const comparison = compareOffers(source, items, true);
  const expected = plans.reviewShoppingPlan(comparison, 'one-store');
  const hook = strategies(); let saved;
  const tree = hook.render(hook.exports.default, { ...strategyProps, result: comparison, context: ctx, onConfirm: plan => { saved = plan; } });
  const summary = nodes(tree, node => node.props?.className === 'plan-review')[0];
  assert.match(text(summary), /SHOPPING PLAN SUMMARYOne Store/);
  assert.ok(text(summary).includes('$4.55'));
  assert.match(text(summary), /2\/2 products covered1 store stop1 product requires coupons/);
  assert.match(text(summary), /123 Main St, Brooklyn/);
  assert.match(text(summary), /0.06 miles away/);
  assert.doesNotMatch(text(summary), /Dataset|simulated-v1|Applied ZIP|mile radius|Coupons included|Item 1|Item 2|Brand|SAVE|Store subtotal|Save /);
  assert.equal(nodes(summary, node => node.props?.className === 'plan-lines').length, 0);
  assert.match(text(summary), /Simulated prices, discounts and availability/);
  nodes(summary, node => node.type === 'button' && text(node) === 'Use This Plan')[0].props.onClick();
  assert.deepEqual(saved.stores, expected.stores);
  assert.deepEqual(saved.context, ctx);
  assert.equal(saved.stores[0].lines[0].quantity, 3);
  assert.equal(saved.stores[0].lines[0].couponCode, 'SAVE');
  assert.equal(saved.stores[0].lines[0].unitCents, 85);
  assert.equal(saved.totalCents, 455);
  assert.equal(saved.context.datasetVersion, 'simulated-v1');
  assert.ok(plans.readConfirmedPlan(JSON.stringify(saved), ctx));
});

test('summary shows only meaningful supported savings and uses unique stores/coupon products rather than quantities', () => {
  const hook = strategies();
  let tree = hook.render(hook.exports.default, { ...strategyProps, weekly: true });
  const summary = () => nodes(tree, node => node.props?.className === 'plan-review')[0];
  assert.ok(text(summary()).includes('Save $2.45'));
  assert.match(text(summary()), /2 store stops0 products require coupons/);
  assert.doesNotMatch(text(summary()), /miles away/);
  const noBaseline = compareOffers([store('geo:a', [offer(1, 1)]), store('geo:b', [offer(2, 2)])], items);
  tree = hook.render(hook.exports.default, { ...strategyProps, weekly: true, result: noBaseline });
  assert.doesNotMatch(text(summary()), /Save |Savings unavailable/);
  tree = hook.render(hook.exports.default, strategyProps);
  assert.doesNotMatch(text(summary()), /Save /);
  nodes(tree, node => node.type === 'input' && node.props.value === 'geo:b')[0].props.onChange();
  tree = hook.render(hook.exports.default, strategyProps);
  assert.ok(text(summary()).includes('$5.85'));
  assert.doesNotMatch(text(summary()), /Save |more than the cheapest/);
});

test('complete cards reveal further ranked stores and restore a persisted alternative as visible and selected', () => {
  const many = compareOffers(Array.from({ length: 7 }, (_, index) => store(`geo:${index}`, [offer(1, index + 1)])), [item(1)]);
  const ctx = { ...context, items: [item(1)] };
  const hook = strategies(); let saved;
  const props = { ...strategyProps, result: many, context: ctx, onConfirm: value => { saved = value; } };
  let tree = hook.render(hook.exports.default, props);
  assert.equal(nodes(tree, node => node.type === 'input' && node.props.type === 'radio').length, 3);
  nodes(tree, node => node.type === 'button' && text(node) === 'Show more complete baskets')[0].props.onClick();
  tree = hook.render(hook.exports.default, props);
  assert.equal(nodes(tree, node => node.type === 'input' && node.props.type === 'radio').length, 6);
  nodes(tree, node => node.type === 'input' && node.props.value === 'geo:5')[0].props.onChange();
  tree = hook.render(hook.exports.default, props);
  nodes(tree, node => node.type === 'button' && text(node) === 'Use This Plan')[0].props.onClick();
  assert.equal(saved.stores[0].id, 'geo:5');
  assert.equal(saved.totalCents, 600);
  const refreshed = strategies();
  const restored = refreshed.render(refreshed.exports.default, { ...props, confirmed: saved });
  assert.equal(nodes(restored, node => node.type === 'input' && node.props.checked)[0].props.value, 'geo:5');
  assert.equal(nodes(restored, node => node.type === 'input' && node.props.type === 'radio').length, 6);
});

test('store name prefix is removed from displayed addresses without changing persisted physical addresses', () => {
  const source = [store('geo:a', [offer(1, 1)]), { ...store('geo:b', [offer(1, 2)]), address: 'Same chain, 123 Main Street, Brooklyn' }];
  const comparison = compareOffers(source, [item(1)]);
  const hook = strategies(); let saved;
  const props = { ...strategyProps, result: comparison, context: { ...context, items: [item(1)] }, onConfirm: value => { saved = value; } };
  let tree = hook.render(hook.exports.default, props);
  assert.deepEqual(nodes(tree, node => node.props?.className === 'basket-address').map(text), ['geo:a Main St', '123 Main Street, Brooklyn']);
  nodes(tree, node => node.type === 'input' && node.props.value === 'geo:b')[0].props.onChange();
  tree = hook.render(hook.exports.default, props);
  assert.doesNotMatch(text(nodes(tree, node => node.props?.className === 'plan-review')[0]), /Same chain, 123/);
  nodes(tree, node => node.type === 'button' && text(node) === 'Use This Plan')[0].props.onClick();
  assert.equal(saved.stores[0].address, 'Same chain, 123 Main Street, Brooklyn');
});
