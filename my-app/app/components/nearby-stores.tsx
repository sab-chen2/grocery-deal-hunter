'use client';

import type { NearbyStore } from '@/src/store-discovery';

export default function NearbyStores({ zip, radius, result, error }: { zip: string; radius: number; result: { stores: NearbyStore[]; truncated: boolean; omitted: number } | null; error: string }) {
  return <section className="nearby-stores" aria-labelledby="nearby-title">
    <h2 id="nearby-title">Grocery stores near {zip}</h2>
    <p>Within {radius} {radius === 1 ? 'mile' : 'miles'} of the ZIP location, measured in a straight line. These are real locations. Prices, discounts and availability shown below are simulated; actual retailer prices and stock are unknown.</p>
    {!result && !error && <p role="status">Finding nearby grocery stores…</p>}
    {error && <p role="alert">{error}</p>}
    {result && <>
      <p role="status">{result.stores.length} stores found{result.truncated ? ' · Showing a limited set of results; more stores may exist.' : ''}{result.omitted ? ` · ${result.omitted} incomplete listings omitted.` : ''}</p>
      {!result.stores.length && <p>No complete grocery store locations were found in this radius. Try a larger radius or another ZIP.</p>}
      <ul className="nearby-store-list">{result.stores.map(store => <li key={store.id}><div><h3>{store.name}</h3><p>{store.address}</p></div><strong>{(store.distanceMeters / 1609.344).toFixed(2)} mi</strong></li>)}</ul>
    </>}
    <p className="fine-print">Powered by <a href="https://www.geoapify.com/">Geoapify</a> · <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>. Listings may be incomplete or outdated.</p>
  </section>;
}
