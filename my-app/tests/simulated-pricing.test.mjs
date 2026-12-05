import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assignPricingProfile, priceDiscoveredStores, simulatedProduct, DATASET_VERSION, PROFILE_COUNT, profileId } from '../src/simulated-pricing.ts';
import { simulatedSeed } from '../src/simulated-seed.ts';
import { prismaPricingRepository } from '../src/server/pricing-repository.ts';
import { loadSimulatedPricing } from '../src/server/pricing-service.ts';
import { compareOffers } from '../src/compare-offers.ts';

const seed = simulatedSeed();
const location = id => ({ id: `geoapify:${id}`, name: `Real Store ${id}`, address: 'Real address', latitude: 0, longitude: 0, distanceMeters: 0, source: 'geoapify' });

test('versioned assignments are independent of order, ZIP, radius or user, and reuse 20 slots', () => {
  const stores = Array.from({ length: 100 }, (_, i) => location(String(i)));
  const mapping = stores.map(store => assignPricingProfile(store.id));
  assert.equal(assignPricingProfile('geoapify:A'), 'simulated-v1:07');
  assert.ok(new Set(mapping).size <= PROFILE_COUNT);
  assert.ok(new Set(mapping).size < stores.length);
  assert.deepEqual(stores.toReversed().map(store => assignPricingProfile(store.id)).toReversed(), mapping);
  assert.ok(mapping.every(id => seed.profiles.some(profile => profile.profileId === id)));
  assert.ok(stores.some(store => assignPricingProfile(store.id, 'simulated-v2') !== assignPricingProfile(store.id)));
  assert.throws(() => assignPricingProfile('name-only'), /provider-scoped/);
  assert.equal(seed.profiles.length, 20);
  assert.deepEqual(simulatedSeed(), seed);
});

test('seed uses exact integer cents, distinct profiles and deliberate missing/unavailable offers', () => {
  assert.equal(new Set(seed.profiles.map(profile => profile.profileId)).size, 20);
  assert.deepEqual(seed.offers[0], { profileId: 'simulated-v1:00', productId: -91000, regularCents: 449, saleCents: 419, couponCents: 399, couponCode: 'SIM-0-0', available: true, validFrom: '2026-01-01 00:00:00+00', validUntil: null });
  assert.ok(seed.offers.every(row => Number.isInteger(row.regularCents) && row.regularCents >= 0));
  assert.ok(seed.offers.some(row => !row.available));
  assert.ok(seed.offers.length < 20 * seed.products.length);
  assert.equal(new Set(seed.profiles.map(profile => seed.offers.find(offer => offer.profileId === profile.profileId && offer.productId === seed.products[0].productId)?.regularCents)).size, 20);
});

test('missing, invalid, unavailable and expired simulated offers never become invented prices', () => {
  const product = seed.products[0];
  const row = { profileId: profileId(0), productId: product.productId, regularCents: 115, saleCents: 105, couponCents: 95, couponCode: 'SIM', available: true, validFrom: null, validUntil: null };
  const offer = simulatedProduct(product, row);
  assert.equal(offer.price, 1.05);
  assert.equal(offer.coupon.price, 0.95);
  const item = { id: 'milk', productId: product.productId, name: 'Milk', quantity: 3 };
  const stores = [{ ...location('x'), products: [offer] }];
  assert.equal(compareOffers(stores, [item]).baskets[0].total, 315);
  assert.equal(compareOffers(stores, [item], true).baskets[0].total, 285);
  for (const change of [{ available: false }, { regularCents: -1 }, { saleCents: 200 }, { couponCents: 1.5 }, { couponCode: null }, { validUntil: '2020-01-01' }, { validFrom: '2099-01-01' }]) assert.equal(simulatedProduct(product, { ...row, ...change }), null);
  const original = location('no-offers');
  const result = priceDiscoveredStores([original], seed.products, []);
  assert.deepEqual(result[0].products, []);
  for (const field of ['id', 'name', 'address', 'latitude', 'longitude']) assert.equal(result[0][field], original[field]);
});

test('Prisma repository scopes profiles, offers and products to the dataset and rejects missing rows', async () => {
  const filters = [];
  let profiles = seed.profiles;
  let offers = seed.offers;
  const table = (name, rows) => ({ where: predicate => {
    if (typeof predicate === 'function') predicate({ profileId: { in: values => filters.push([name, values]) }, productId: { in: values => filters.push([name, values]) } });
    else filters.push([name, predicate]);
    return { all: async () => rows() };
  } });
  const database = { orm: { public: { PricingProfile: table('profiles', () => profiles), SimulatedOffer: table('offers', () => offers), Product: table('products', () => seed.products) } } };
  const repository = prismaPricingRepository(database);
  const result = await repository.readDataset();
  assert.deepEqual(result.products, seed.products);
  assert.deepEqual(filters[0], ['profiles', { datasetVersion: DATASET_VERSION }]);
  assert.deepEqual(filters[1][1].sort(), seed.profiles.map(row => row.profileId).sort());
  assert.equal(filters[2][1].length, 15);
  profiles = [];
  await assert.rejects(repository.readDataset(), /incomplete/);
  profiles = seed.profiles; offers = [];
  await assert.rejects(repository.readDataset(), /No simulated offers/);
});

test('pricing service preserves real identities, stable assignments and database failures', async () => {
  const stores = [location('A'), location('B')];
  const provider = { source: 'geoapify', geocode: async () => ({ latitude: 0, longitude: 0 }), search: async () => ({ locations: stores, truncated: false, omitted: 0 }) };
  const repo = { readDataset: async () => ({ products: seed.products, offers: seed.offers }) };
  const response = await loadSimulatedPricing(repo, provider, '11201', 1, new AbortController().signal);
  assert.equal(response.pricingSource, 'simulated');
  assert.equal(response.products.length, 15);
  assert.deepEqual(response.stores.map(store => store.name), stores.map(store => store.name));
  assert.deepEqual(response.stores.map(store => store.profileId), stores.map(store => assignPricingProfile(store.id)));
  await assert.rejects(loadSimulatedPricing({ readDataset: async () => { throw new Error('DB offline'); } }, provider, '11201', 1, new AbortController().signal), /DB offline/);
});
