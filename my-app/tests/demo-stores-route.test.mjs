import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GET } from '../app/api/demo/stores/route.ts';

const request = (params = '') => new Request(`http://localhost/api/demo/stores${params}`);

test('ZIP filtering returns only exact matches without external location requests', async (t) => {
  t.mock.method(globalThis, 'fetch', () => { throw new Error('Unexpected external request'); });
  const response = await GET(request('?zip=11201'));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('Cache-Control'), 'no-store');
  const { stores } = await response.json();
  assert.equal(stores.length, 3);
  assert.ok(stores.every(store => store.zipCode === '11201' && store.source === 'demo'));
  assert.deepEqual(stores.map(store => store.name), ['Budget Pantry', 'Fresh Basket', 'Neighborhood Foods']);
  for (const zip of ['11202', '90210', '01234']) {
    const unavailable = await GET(request(`?zip=${zip}`));
    assert.equal(unavailable.status, 200);
    assert.deepEqual(await unavailable.json(), { stores: [] });
  }
});

test('malformed ZIPs and oversized searches are rejected before retrieval', async () => {
  for (const zip of ['1120', '112011', 'abcde', '1120a', '11201-1234', ' 11201']) {
    const response = await GET(request(`?zip=${encodeURIComponent(zip)}`));
    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), { error: 'Provide a valid search and five-digit ZIP code.' });
  }
  assert.equal((await GET(request(`?q=${'x'.repeat(101)}`))).status, 400);
  assert.equal((await GET(request(`?q=${'x'.repeat(100)}`))).status, 200);
});

test('store and product searches remain scoped to the requested ZIP', async () => {
  const byName = await (await GET(request('?zip=11201&q=budget'))).json();
  assert.deepEqual(byName.stores.map(store => store.name), ['Budget Pantry']);
  const byProduct = await (await GET(request('?zip=11201&q=%20EGGS%20'))).json();
  assert.equal(byProduct.stores.length, 3);
  assert.ok(byProduct.stores.every(store => store.products.some(product => /eggs/i.test(product.name))));
  for (const params of ['?zip=90210&q=eggs', '?zip=11201&q=nonexistent-product']) {
    assert.deepEqual(await (await GET(request(params))).json(), { stores: [] });
  }
});

test('omitted optional filters return the fixture catalog', async () => {
  const { stores } = await (await GET(request())).json();
  assert.equal(stores.length, 3);
  assert.equal(stores.flatMap(store => store.products).length, 45);
});
