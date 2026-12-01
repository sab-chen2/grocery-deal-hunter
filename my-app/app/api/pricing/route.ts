import { getDatabase } from '../../../src/prisma/db.ts';
import { geoapifyProvider } from '../../../src/server/geoapify.ts';
import { prismaPricingRepository } from '../../../src/server/pricing-repository.ts';
import { loadSimulatedPricing } from '../../../src/server/pricing-service.ts';
import { DiscoveryError } from '../../../src/store-discovery.ts';

export const runtime = 'nodejs';
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const zip = params.get('zip') || '';
  const radius = params.get('radius') || '';
  const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...(status === 429 ? { 'Retry-After': '60' } : {}) } });
  if (params.getAll('zip').length !== 1 || params.getAll('radius').length !== 1 || !/^\d{5}$/.test(zip) || !['1', '5', '10'].includes(radius)) return json({ error: 'Provide a five-digit ZIP and radius of 1, 5, or 10 miles.' }, 400);
  if (!process.env.geoapify_api?.trim()) return json({ error: 'Store discovery is not configured.' }, 503);
  try {
    const database = getDatabase();
    const result = await loadSimulatedPricing(prismaPricingRepository(database), geoapifyProvider(process.env.geoapify_api.trim()), zip, Number(radius), AbortSignal.any([request.signal, AbortSignal.timeout(20000)]));
    return json(result);
  } catch (error) {
    if (error instanceof DiscoveryError) return json({ error: error.message }, error.status);
    return json({ error: 'Simulated pricing is unavailable. Check the database connection, migrations, and seeded dataset. No substitute prices were used.' }, 503);
  }
}
