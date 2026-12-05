import { test } from 'node:test';
import assert from 'node:assert/strict';
import { discoverStores, haversineMeters } from '../src/store-discovery.ts';
import { GET } from '../app/api/stores/route.ts';

const center = { latitude: 40.69, longitude: -73.98 };
const geocode = { results: [{ lat: center.latitude, lon: center.longitude, postcode: '11201', country_code: 'us' }] };
const feature = (id, longitude = center.longitude, overrides = {}) => ({ type: 'Feature', properties: { place_id: id, name: `Store ${id}`, formatted: '10 Test Street, Brooklyn, NY', ...overrides }, geometry: { type: 'Point', coordinates: [longitude, center.latitude] } });
const request = (query = '?zip=11201&radius=1') => new Request(`http://localhost/api/stores${query}`);

test('Haversine handles identical points, known distance, and antimeridian', () => {
  assert.equal(haversineMeters(center, center), 0);
  assert.ok(Math.abs(haversineMeters({ latitude: 0, longitude: 0 }, { latitude: 0, longitude: 1 }) - 111195) < 1);
  assert.ok(haversineMeters({ latitude: 0, longitude: 179.9 }, { latitude: 0, longitude: -179.9 }) < 23000);
});

test('radius filtering is inclusive, deduplicates stable IDs, and sorts by distance/ID', async () => {
  const locations = [0.1, 0.01, 0.05, 0].map((delta, i) => ({ id: String(i), name: 'Store', address: 'Address', latitude: 0, longitude: delta, source: 'geoapify' }));
  const provider = { source: 'test-provider', geocode: async () => ({ latitude: 0, longitude: 0 }), search: async () => ({ locations: [...locations, locations[1]], truncated: false, omitted: 0 }) };
  const one = await discoverStores(provider, '11201', 1, new AbortController().signal);
  const five = await discoverStores(provider, '11201', 5, new AbortController().signal);
  const ten = await discoverStores(provider, '11201', 10, new AbortController().signal);
  assert.deepEqual(one.stores.map(row => row.id), ['3', '1']);
  assert.equal(one.source, 'test-provider');
  assert.deepEqual(five.stores.map(row => row.id), ['3', '1', '2']);
  assert.deepEqual(ten.stores.map(row => row.id), ['3', '1', '2', '0']);
  assert.ok(ten.stores.every(row => row.distanceMeters <= 16093.44));
  const exactRadius = haversineMeters({ latitude: 0, longitude: 0 }, locations[1]) / 1609.344;
  const boundary = await discoverStores(provider, '11201', exactRadius, new AbortController().signal);
  assert.ok(boundary.stores.some(row => row.id === '1'));
});

test('store API validates inputs before accessing credentials or provider', async t => {
  t.mock.method(globalThis, 'fetch', () => { throw new Error('Unexpected network request'); });
  for (const query of ['?zip=bad&radius=1', '?radius=1', '?zip=11201&radius=2', '?zip=11201&radius=01', '?zip=11201&radius=1&radius=5', '?zip=11201&zip=10001&radius=1']) {
    assert.equal((await GET(request(query))).status, 400);
  }
});

test('Geoapify contract: exact US ZIP, correct coordinate order, radius, IDs, omissions', async t => {
  const original = process.env.geoapify_api;
  process.env.geoapify_api = 'test-secret';
  t.after(() => { if (original === undefined) delete process.env.geoapify_api; else process.env.geoapify_api = original; });
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push(url);
    assert.equal(url.origin, 'https://api.geoapify.com');
    assert.equal(url.searchParams.get('apiKey'), 'test-secret');
    assert.equal(options.cache, 'no-store');
    assert.ok(options.signal);
    if (url.pathname === '/v1/geocode/search') {
      assert.equal(url.searchParams.get('postcode'), '11201');
      assert.equal(url.searchParams.get('filter'), 'countrycode:us');
      return Response.json(geocode);
    }
    assert.equal(url.searchParams.get('filter'), `circle:${center.longitude},${center.latitude},1609.344`);
    assert.equal(url.searchParams.get('limit'), '200');
    assert.ok(url.searchParams.get('categories').includes('commercial.supermarket'));
    assert.ok(url.searchParams.get('categories').includes('commercial.convenience'));
    return Response.json({ features: [feature('a'), feature('a'), feature('b', -73.979), feature('outside', -70), feature('invalid', -73.98, { name: '' })] });
  });
  const response = await GET(request());
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('Cache-Control'), 'no-store');
  const result = await response.json();
  assert.deepEqual(result.stores.map(row => row.id), ['geoapify:a', 'geoapify:b']);
  assert.equal(result.omitted, 1);
  assert.equal(calls.length, 2);
  assert.ok(result.stores.every(row => row.name && row.address && Number.isFinite(row.distanceMeters)));
  assert.doesNotMatch(JSON.stringify(result), /test-secret|apiKey/);
});

test('provider errors, missing key, malformed data, no ZIP, empty results and rate limits', async t => {
  const original = process.env.geoapify_api;
  t.after(() => { if (original === undefined) delete process.env.geoapify_api; else process.env.geoapify_api = original; });
  delete process.env.geoapify_api;
  assert.equal((await GET(request())).status, 503);
  process.env.geoapify_api = 'test-secret';
  let handler;
  t.mock.method(globalThis, 'fetch', (...args) => handler(...args));
  for (const [upstream, expected] of [[429, 429], [403, 502], [500, 502]]) {
    handler = async () => Response.json({ error: 'test-secret private details' }, { status: upstream });
    const response = await GET(request());
    assert.equal(response.status, expected);
    if (upstream === 429) assert.equal(response.headers.get('Retry-After'), '60');
    assert.doesNotMatch(JSON.stringify(await response.json()), /test-secret|private details/);
  }
  handler = async () => { throw new Error('test-secret network failure'); };
  assert.equal((await GET(request())).status, 503);
  handler = async () => new Response('invalid JSON');
  assert.equal((await GET(request())).status, 502);
  for (const results of [[], [{ ...geocode.results[0], country_code: 'ca' }], [{ ...geocode.results[0], postcode: '10001' }], [{ ...geocode.results[0], lat: 999 }]]) {
    handler = async () => Response.json({ results });
    assert.equal((await GET(request())).status, 404);
  }
  handler = async url => Response.json(url.pathname.includes('geocode') ? geocode : { features: [] });
  assert.deepEqual((await (await GET(request())).json()).stores, []);
  handler = async url => Response.json(url.pathname.includes('geocode') ? geocode : { bad: [] });
  assert.equal((await GET(request())).status, 502);
  handler = async url => Response.json(url.pathname.includes('geocode') ? geocode : { features: [feature('invalid', 999), feature('missing-name', -73.98, { name: null })] });
  assert.equal((await GET(request())).status, 502);
  handler = async url => Response.json(url.pathname.includes('geocode') ? geocode : { features: Array.from({ length: 200 }, (_, i) => feature(String(i))) });
  assert.equal((await (await GET(request())).json()).truncated, true);
  handler = async () => { throw new DOMException('aborted', 'AbortError'); };
  const controller = new AbortController(); controller.abort();
  assert.equal((await GET(new Request(request(), { signal: controller.signal }))).status, 504);
});
