import { DiscoveryError, validCoordinates, type Coordinates, type StoreDiscoveryProvider, type StoreLocation } from '../store-discovery.ts';

function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' ? value as Record<string, unknown> : {};
}
const nonempty = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;

// Imported only by the server route. Never return provider URLs or raw errors containing the key.
export function geoapifyProvider(key: string): StoreDiscoveryProvider {
  async function request(path: string, params: Record<string, string>, signal: AbortSignal) {
    const url = new URL(path, 'https://api.geoapify.com');
    url.search = new URLSearchParams({ ...params, apiKey: key }).toString();
    let response: Response;
    try { response = await fetch(url, { signal, cache: 'no-store' }); }
    catch { throw new DiscoveryError(signal.aborted ? 504 : 503, signal.aborted ? 'Store discovery timed out. Please try again.' : 'The location service is temporarily unavailable.'); }
    if (response.status === 429) throw new DiscoveryError(429, 'Store discovery is busy or its quota is exhausted. Please try again later.');
    if (!response.ok) throw new DiscoveryError(502, 'The location service could not complete this search.');
    try { return record(await response.json()); }
    catch { throw new DiscoveryError(502, 'The location service returned an unreadable response.'); }
  }
  return {
    source: 'geoapify',
    async geocode(zip, signal) {
      const data = await request('/v1/geocode/search', { postcode: zip, country: 'United States', filter: 'countrycode:us', type: 'postcode', format: 'json', limit: '5' }, signal);
      if (!Array.isArray(data.results)) throw new DiscoveryError(502, 'The location service returned an invalid response.');
      for (const raw of data.results) {
        const row = record(raw);
        const center = { latitude: row.lat, longitude: row.lon };
        if (row.country_code === 'us' && row.postcode === zip && typeof center.latitude === 'number' && typeof center.longitude === 'number' && validCoordinates(center as Coordinates)) return center as Coordinates;
      }
      throw new DiscoveryError(404, 'We could not locate that US ZIP code. Check the ZIP and try again.');
    },
    async search(center, radiusMeters, signal) {
      const limit = 200;
      const data = await request('/v2/places', { categories: 'commercial.supermarket,commercial.convenience,commercial.food_and_drink.fruit_and_vegetable,commercial.food_and_drink.health_food,commercial.food_and_drink.organic', filter: `circle:${center.longitude},${center.latitude},${radiusMeters}`, bias: `proximity:${center.longitude},${center.latitude}`, limit: String(limit) }, signal);
      if (!Array.isArray(data.features)) throw new DiscoveryError(502, 'The location service returned an invalid store list.');
      const locations: StoreLocation[] = [];
      for (const raw of data.features) {
        const feature = record(raw);
        const row = record(feature.properties);
        const coordinates = record(feature.geometry).coordinates;
        if (!Array.isArray(coordinates) || coordinates.length < 2 || typeof coordinates[0] !== 'number' || typeof coordinates[1] !== 'number') continue;
        const point = { longitude: coordinates[0], latitude: coordinates[1] };
        if (!validCoordinates(point) || !nonempty(row.place_id) || !nonempty(row.name) || !nonempty(row.formatted)) continue;
        locations.push({ ...point, id: `geoapify:${row.place_id}`, name: row.name.trim(), address: row.formatted.trim(), source: 'geoapify' });
      }
      if (data.features.length && !locations.length) throw new DiscoveryError(502, 'No complete store locations were returned. Please try another search.');
      return { locations, truncated: data.features.length >= limit, omitted: data.features.length - locations.length };
    },
  };
}
