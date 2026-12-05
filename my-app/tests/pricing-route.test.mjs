import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GET } from '../app/api/pricing/route.ts';

test('pricing API rejects invalid parameters and fails closed without database credentials', async t => {
  const savedUrl = process.env.DATABASE_URL;
  const savedKey = process.env.geoapify_api;
  t.after(() => {
    if (savedUrl === undefined) delete process.env.DATABASE_URL; else process.env.DATABASE_URL = savedUrl;
    if (savedKey === undefined) delete process.env.geoapify_api; else process.env.geoapify_api = savedKey;
  });
  delete process.env.DATABASE_URL;
  process.env.geoapify_api = 'test-secret';
  t.mock.method(globalThis, 'fetch', () => { throw new Error('Unexpected live discovery request'); });
  const request = query => new Request(`http://localhost/api/pricing${query}`);
  for (const query of ['', '?zip=bad&radius=1', '?zip=11201&radius=3', '?zip=11201&radius=1&radius=5']) assert.equal((await GET(request(query))).status, 400);
  const response = await GET(request('?zip=11201&radius=1'));
  assert.equal(response.status, 503);
  assert.equal(response.headers.get('Cache-Control'), 'no-store');
  const body = await response.json();
  assert.match(body.error, /No substitute prices/);
  assert.equal(body.stores, undefined);
  assert.doesNotMatch(JSON.stringify(body), /test-secret|postgresql:\/\//);
});
