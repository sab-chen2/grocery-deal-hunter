'use client';

import { useEffect, useState } from 'react';
import type { NearbyStore } from '@/src/store-discovery';

export default function NearbyStores({ zip, radius }: { zip: string; radius: number }) {
  const [result, setResult] = useState<{ stores: NearbyStore[]; truncated: boolean; omitted: number } | null>(null);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(`/api/stores?zip=${encodeURIComponent(zip)}&radius=${radius}`, { signal: controller.signal });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Unable to load nearby stores.');
        if (!Array.isArray(data.stores)) throw new Error('Unable to read nearby stores.');
        if (!controller.signal.aborted) setResult(data);
      } catch (failure) {
        if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : 'Unable to load nearby stores.');
      }
    }
    void load();
    return () => controller.abort();
  }, [zip, radius, retry]);
  return <section className="nearby-stores" aria-labelledby="nearby-title">
    <h2 id="nearby-title">Grocery stores near {zip}</h2>
    <p>Within {radius} {radius === 1 ? 'mile' : 'miles'} of the ZIP location, measured in a straight line. These are real store locations; prices and stock are not available.</p>
    {!result && !error && <p role="status">Finding nearby grocery stores…</p>}
    {error && <div role="alert"><p>{error}</p><button onClick={() => { setError(''); setResult(null); setRetry(value => value + 1); }}>Try store search again</button></div>}
    {result && <>
      <p role="status">{result.stores.length} stores found{result.truncated ? ' · Showing a limited set of results; more stores may exist.' : ''}{result.omitted ? ` · ${result.omitted} incomplete listings omitted.` : ''}</p>
      {!result.stores.length && <p>No complete grocery store locations were found in this radius. Try a larger radius or another ZIP.</p>}
      <ul className="nearby-store-list">{result.stores.map(store => <li key={store.id}><div><h3>{store.name}</h3><p>{store.address}</p></div><strong>{(store.distanceMeters / 1609.344).toFixed(2)} mi</strong></li>)}</ul>
    </>}
    <p className="fine-print">Powered by <a href="https://www.geoapify.com/">Geoapify</a> · <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>. Listings may be incomplete or outdated.</p>
  </section>;
}
