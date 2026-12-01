export type Coordinates = { latitude: number; longitude: number };
export type StoreLocation = Coordinates & { id: string; name: string; address: string; source: string };
export type NearbyStore = StoreLocation & { distanceMeters: number };
export interface StoreDiscoveryProvider {
  source: string;
  geocode(zip: string, signal: AbortSignal): Promise<Coordinates>;
  search(center: Coordinates, radiusMeters: number, signal: AbortSignal): Promise<{ locations: StoreLocation[]; truncated: boolean; omitted: number }>;
}

export class DiscoveryError extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}

export function validCoordinates(point: Coordinates) {
  return Number.isFinite(point.latitude) && Math.abs(point.latitude) <= 90 && Number.isFinite(point.longitude) && Math.abs(point.longitude) <= 180;
}

export function haversineMeters(a: Coordinates, b: Coordinates) {
  const radians = (degrees: number) => degrees * Math.PI / 180;
  const lat = radians(b.latitude - a.latitude);
  const lon = radians(b.longitude - a.longitude);
  const h = Math.sin(lat / 2) ** 2 + Math.cos(radians(a.latitude)) * Math.cos(radians(b.latitude)) * Math.sin(lon / 2) ** 2;
  return 6371008.8 * 2 * Math.asin(Math.sqrt(Math.min(1, Math.max(0, h))));
}

export async function discoverStores(provider: StoreDiscoveryProvider, zip: string, radius: number, signal: AbortSignal) {
  const center = await provider.geocode(zip, signal);
  if (!validCoordinates(center)) throw new DiscoveryError(502, 'The location service returned invalid coordinates.');
  const radiusMeters = radius * 1609.344;
  const { locations, truncated, omitted } = await provider.search(center, radiusMeters, signal);
  const unique = new Map<string, NearbyStore>();
  for (const location of locations) {
    if (!location.id || !location.name || !location.address || !validCoordinates(location)) continue;
    const distanceMeters = haversineMeters(center, location);
    if (distanceMeters <= radiusMeters && !unique.has(location.id)) unique.set(location.id, { ...location, distanceMeters });
  }
  const stores = [...unique.values()].sort((a, b) => a.distanceMeters - b.distanceMeters || a.id.localeCompare(b.id));
  return { zip, radius, center, stores, truncated, omitted, source: provider.source };
}
