import { getDatabase } from '../../../src/prisma/db.ts';
import { discoverStores, DiscoveryError } from '../../../src/store-discovery.ts';
import { geoapifyProvider } from '../../../src/server/geoapify.ts';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  // Preserve develop's database catalog when no discovery parameters are supplied.
  if (params.size === 0) {
    try {
      const stores = await getDatabase().orm.public.Store.select('storeId', 'name', 'websiteUrl').orderBy(store => store.name.asc()).all();
      return Response.json({ stores }, { headers: { 'Cache-Control': 'no-store' } });
    } catch {
      return Response.json({ error: 'Unable to retrieve stores' }, { status: 500, headers: { 'Cache-Control': 'no-store' } });
    }
  }
  const zip = params.get('zip') || '';
  const radius = params.get('radius') || '';
  const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store', ...(status === 429 ? { 'Retry-After': '60' } : {}) } });
  if (params.getAll('zip').length !== 1 || params.getAll('radius').length !== 1 || !/^\d{5}$/.test(zip) || !['1', '5', '10'].includes(radius)) return json({ error: 'Provide a five-digit ZIP and a radius of 1, 5, or 10 miles.' }, 400);
  const key = process.env.geoapify_api?.trim();
  if (!key) return json({ error: 'Store discovery is not configured yet. Please try again later.' }, 503);
  try {
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(15000)]);
    return json(await discoverStores(geoapifyProvider(key), zip, Number(radius), signal));
  } catch (failure) {
    if (failure instanceof DiscoveryError) return json({ error: failure.message }, failure.status);
    return json({ error: 'We could not load nearby grocery stores. Please try again.' }, 503);
  }
}
