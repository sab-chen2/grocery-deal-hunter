'use client';

import { useEffect, useRef, useState } from 'react';
import { useShoppingPreferences } from './use-shopping-preferences';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useShoppingList } from './use-shopping-list';
import ShoppingListPanel from './shopping-list-panel';
import ItemPriceComparison from './item-price-comparison';
import ShoppingStrategies from './shopping-strategies';
import { useShoppingPlan } from './use-shopping-plan';
import { dollars, type DemoStore, type ProductOffer } from '@/src/demo-store';
import { compareOffers } from '@/src/compare-offers';
import { resolveZip, validateLocation } from '@/src/shopping-preferences';
import { comparisonIssue } from '@/src/comparison-prerequisites';

export default function StoreExplorer({ comparison = false, initialZip }: { comparison?: boolean; initialZip?: string }) {
  const preferences = useShoppingPreferences();
  if (!preferences.loaded) return <main id="main-content"><p role="status">Loading your shopping preferences…</p></main>;
  const appliedZip = resolveZip(initialZip, preferences.zip);
  return <Explorer key={`${appliedZip}:${preferences.radius}`} comparison={comparison} initialZip={appliedZip} />;
}

function Explorer({ comparison, initialZip }: { comparison: boolean; initialZip: string }) {
  const router = useRouter();
  const preferences = useShoppingPreferences();
  const drawer = useRef<HTMLDialogElement>(null);
  const { items, addItem, removeItem, count } = useShoppingList();
  const [zip, setZip] = useState(initialZip);
  const [radius, setRadius] = useState(preferences.radius);
  const [locationError, setLocationError] = useState('');
  const [stores, setStores] = useState<DemoStore[]>([]);
  const [products, setProducts] = useState<Pick<ProductOffer, 'productId' | 'name' | 'brand' | 'category' | 'size'>[]>([]);
  const [discovery, setDiscovery] = useState<{ truncated: boolean; omitted: number } | null>(null);
  const [loadError, setLoadError] = useState('');
  const confirmedRadius = preferences.radius;
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [retry, setRetry] = useState(0);
  const [error, setError] = useState('');
  const [announcement, setAnnouncement] = useState('');
  const [query, setQuery] = useState('');
  const [weeklyChoice, setWeekly] = useState<boolean | null>(null);
  const [datasetVersion, setDatasetVersion] = useState('');
  const coupons = preferences.coupons;
  const { update: updatePreferences } = preferences;

  useEffect(() => {
    updatePreferences({ zip: initialZip });
  }, [initialZip, updatePreferences]);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(`/api/pricing?zip=${encodeURIComponent(initialZip)}&radius=${confirmedRadius}`, {
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(20000)]),
        });
        const data = await response.json();
        if (!response.ok || !Array.isArray(data.stores) || !Array.isArray(data.products) || typeof data.datasetVersion !== 'string' || !data.datasetVersion) throw new Error(data.error || 'Unable to load simulated prices.');
        if (!controller.signal.aborted) { setLoadError(''); setStores(data.stores); setProducts(data.products); setDiscovery({ truncated: data.truncated, omitted: data.omitted }); setDatasetVersion(data.datasetVersion); setStatus('ready'); }
      } catch (failure) {
        if (!controller.signal.aborted) { setLoadError(failure instanceof Error ? failure.message : 'Unable to load simulated prices.'); setStatus('error'); }
      }
    }
    void load();
    return () => controller.abort();
  }, [initialZip, confirmedRadius, retry]);

  const visibleProducts = products.filter(product => `${product.name} ${product.brand} ${product.category} ${product.size}`.toLowerCase().includes(query.toLowerCase().trim()));
  const unmatched = items.filter(item => item.productId === undefined);
  const result = compareOffers(stores, items, coupons);
  const planContext = datasetVersion ? { zip: initialZip, radius: confirmedRadius, coupons, datasetVersion, items } : null;
  const plan = useShoppingPlan(planContext);
  const weekly = weeklyChoice ?? plan.confirmed?.strategy === 'split';
  const searchHref = `/?zip=${encodeURIComponent(initialZip)}`;
  const pendingLocation = zip !== initialZip || radius !== preferences.radius;
  const issue = comparisonIssue(items, initialZip, pendingLocation);
  const readyToCompare = !issue && status === 'ready';
  const compareAction = <div className="compare-action"><p>{issue || 'Next: compare each item across stores in your ZIP.'}</p>{readyToCompare ? <Link className="button" href={`/compare?zip=${initialZip}`}>Compare prices ({count})</Link> : <button disabled>Compare prices</button>}</div>;

  function addProduct(product: Pick<ProductOffer, 'productId' | 'name' | 'brand' | 'category' | 'size'>, quantity = 1, replaceId?: string) {
    try {
      addItem(product.name, quantity, { productId: product.productId, size: product.size });
      if (replaceId) removeItem(replaceId);
      setError('');
      setAnnouncement(`${product.name} added to your list.`);
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Unable to add item.'); }
  }

  return <main id="main-content">
    <section className={`hero ${comparison ? 'hero-compact' : ''}`}>
      <div>
        <p className="eyebrow"><span className="little-star" aria-hidden="true">✳</span> Good food. Thoughtful spending.</p>
        <h1>{comparison ? <>Your list.<br /><em>Your best price.</em></> : <>The weekly shop,<br /><em>a little smarter.</em></>}</h1>
        <p className="hero-description">{comparison ? 'One easy stop or a few extra savings. Find the shop that works for you.' : 'Make your list. Compare nearby stores. Keep a little more for the good stuff.'}</p>
        {!comparison && <a className="text-link" href="#shop">Let’s make your list <span aria-hidden="true">↘</span></a>}
      </div>
      {!comparison && <div className="market-note" aria-label="A little planning goes a long way">
        <span className="note-top">THE EVERYDAY ESSENTIALS</span>
        <div className="market-produce" aria-hidden="true"><span className="pear" /><span className="tomato"><i /></span><span className="orange" /></div>
        <p>A little planning.<br /><em>A fuller basket.</em></p>
        <span className="note-bottom">Made for your real-life grocery list.</span>
      </div>}
    </section>

    <div className="location-bar" id="shop">
      <form noValidate onSubmit={event => {
        event.preventDefault();
        try { validateLocation(zip, radius); }
        catch (failure) { setLocationError(failure instanceof Error ? failure.message : 'Check your location.'); return; }
        setLocationError('');
        updatePreferences({ zip, radius });
        if (zip === initialZip) { setStatus('loading'); setRetry(value => value + 1); }
        else router.push(`${comparison ? '/compare' : '/'}?zip=${encodeURIComponent(zip)}`, { scroll: false });
      }}>
        <label htmlFor="zip">Shopping near</label>
        <input id="zip" name="zip" aria-invalid={Boolean(locationError)} aria-describedby={locationError ? 'zip-hint location-error' : 'zip-hint'} autoComplete="postal-code" value={zip} inputMode="numeric" pattern="[0-9]{5}" maxLength={5} required onChange={event => { setZip(event.target.value); setLocationError(''); }} />
        <label htmlFor="radius">Preferred radius</label>
        <select id="radius" name="radius" aria-describedby="radius-hint" value={radius} onChange={event => setRadius(Number(event.target.value))}>
          {[1, 5, 10].map(miles => <option key={miles} value={miles}>{miles} {miles === 1 ? 'mile' : 'miles'}</option>)}
        </select>
        <button className="text-button" type="submit">Apply location</button>
        {pendingLocation && <button type="button" className="text-button" onClick={() => { setZip(initialZip); setRadius(preferences.radius); setLocationError(''); }}>Cancel changes</button>}
      </form>
      <p id="zip-hint"><span className="demo-dot" /> Simulated prices <span className="location-detail">· Try Brooklyn, 11201</span></p>
    </div>
    <p id="radius-hint" className="section-description">Nearby stores use your confirmed radius. All prices, discounts, and availability are simulated from database profiles, not retailer offers.</p>
    {locationError && <p id="location-error" className="notice error" role="alert">{locationError}</p>}
    <p className="section-description" role="status">Confirmed ZIP: <strong>{initialZip}</strong> · Preferred radius: {preferences.radius} {preferences.radius === 1 ? 'mile' : 'miles'}.{pendingLocation && ' You have unapplied location changes.'}</p>
    <label className="coupon-toggle"><input type="checkbox" checked={coupons} onChange={event => preferences.update({ coupons: event.target.checked })} /> Include prices that need a coupon</label>
    {!preferences.canSave && <p role="status">Preferences will last for this page session because browser storage is unavailable.</p>}
    {error && <p className="notice error" role="alert">{error}</p>}
    <p className="sr-only" role="status">{announcement}</p>

    <div className="shop-layout">
      <div className="shop-main">
        <div className="section-heading"><div><p className="eyebrow">{comparison ? '02 / FIND YOUR FAVORITE' : '01 / BUILD YOUR BASKET'}</p><h2>{comparison ? 'A good deal, your way.' : 'What’s on your list?'}</h2></div>{comparison && <Link className="text-link" href={searchHref}>Edit list ↗</Link>}</div>
        {status === 'loading' && <div className="empty-state" role="status"><span className="loading-dot" /><h3>Checking the shelves…</h3><p>Finding nearby grocery stores and simulated prices in {initialZip}, within {confirmedRadius} {confirmedRadius === 1 ? 'mile' : 'miles'}.</p></div>}
        {status === 'error' && <div className="empty-state" role="alert"><h3>We couldn’t get prices just yet.</h3><p>{loadError || 'Your list is safe. Try again in a moment.'}</p><button onClick={() => { setStatus('loading'); setRetry(value => value + 1); }}>Try again</button></div>}
        {status === 'ready' && !stores.length && <p className="notice" role="status">No complete grocery store locations were found within {confirmedRadius} {confirmedRadius === 1 ? 'mile' : 'miles'} of ZIP {initialZip}. Try a larger radius or another ZIP. Your list is safe.</p>}
        {status === 'ready' && (discovery?.truncated || Boolean(discovery?.omitted)) && <p className="fine-print" role="status">{discovery?.truncated && 'Store discovery returned a limited set of results; more stores may exist. '}{Boolean(discovery?.omitted) && `${discovery!.omitted} incomplete store listings omitted.`}</p>}

        {!comparison && <>
          <p className="section-description">Choose the product and size you usually buy. Or jot down an item in your list.</p>
          <label className="product-search"><span className="sr-only">Search listed products</span><span aria-hidden="true">⌕</span><input type="search" placeholder="Find eggs, coffee, your everyday favorites…" value={query} onChange={event => setQuery(event.target.value)} /></label>
          {unmatched.length > 0 && <div className="matching-panel"><h3>One little detail…</h3><p>Choose a product and size for each item so we can compare like for like.</p>{unmatched.map(item => <label key={item.id}>{item.name}<select disabled={status !== 'ready' || !products.length} value="" onChange={event => {
            const product = products.find(product => product.productId === Number(event.target.value));
            if (product) addProduct(product, item.quantity, item.id);
          }}><option value="">Choose product & size</option>{products.map(product => <option key={product.productId} value={product.productId}>{product.name} · {product.size}</option>)}</select></label>)}</div>}
          {status === 'ready' && <>
            <p className="results-count">{visibleProducts.length} listed {visibleProducts.length === 1 ? 'essential' : 'essentials'} in {initialZip}</p>
            <div className="product-list">{visibleProducts.map(product => {
              const quantity = items.find(item => item.productId === product.productId)?.quantity;
              const offers = compareOffers(stores, [{ id: `product:${product.productId}`, productId: product.productId, name: product.name, quantity: 1 }], coupons);
              const best = offers.bestOffers[0]?.best;
              return <article className="product-row" key={product.productId}>
                <span className="product-monogram" aria-hidden="true">{product.name.slice(0, 1)}</span>
                <div className="product-info"><span className="product-category">{product.category}</span><h3>{product.name}</h3><p>{product.brand} · {product.size}{quantity ? ` · ${quantity} in your list` : ''}</p><p>{best ? `From ${dollars(best.cents / 100)} per package · Simulated price${best.couponApplied ? ' · Simulated coupon required' : ''}` : 'No eligible simulated offer'}</p></div>
                <button className="add-product" aria-label={`Add ${product.name}, ${product.size}`} onClick={() => addProduct(product)}><span aria-hidden="true">+</span> Add</button>
              </article>;
            })}</div>
            {!visibleProducts.length && <div className="empty-state"><h3>{products.length ? 'Nothing by that name yet.' : 'No listed products here yet.'}</h3><p>{products.length ? 'Try another search, or add a custom item to your list.' : 'Try another ZIP code. Your shopping list will stay with you.'}</p>{query && <button className="text-button" onClick={() => setQuery('')}>Clear search</button>}</div>}
          </>}
        </>}

        {comparison && <>
          {status === 'ready' && (issue ? <div className="empty-state"><h3>{items.length ? 'Let’s finish your search first.' : 'A great shop starts with a list.'}</h3><p>{issue}</p>{!pendingLocation && <Link className="button" href={searchHref}>Build my list</Link>}{plan.confirmed && <p role="status">Your confirmed plan is still saved for the applied location. Apply or cancel draft changes to continue.</p>}</div> : planContext && <ShoppingStrategies
            result={result} context={planContext} weekly={weekly} onStrategyChange={setWeekly}
            confirmed={plan.confirmed} onConfirm={plan.save} canSave={plan.canSave} disabled={pendingLocation}
          />)}
        </>}
        <p className="fine-print">Store locations powered by <a href="https://www.geoapify.com/">Geoapify</a> · <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>. Distances are straight-line from the ZIP location. Listings may be incomplete or outdated.</p>
      </div>
      <aside className="list-sidebar"><ShoppingListPanel />
        {!comparison && compareAction}
      </aside>
      {comparison && readyToCompare && <ItemPriceComparison result={result} zip={initialZip} products={products} />}
    </div>
    <button className="mobile-list-button" onClick={() => drawer.current?.showModal()}>View list · {count} units</button>
    <dialog ref={drawer} className="mobile-list-drawer" aria-label="Your shopping list" onClick={event => { if (event.target === drawer.current) drawer.current.close(); }}>
      <ShoppingListPanel idPrefix="drawer" onClose={() => drawer.current?.close()} />
      {!comparison && compareAction}
      {unmatched.length > 0 && <button onClick={() => drawer.current?.close()}>Return to product matching</button>}
    </dialog>
    <div className="page-note"><span aria-hidden="true">✳</span><p>A little less scrolling.<br /><strong>A little more saving.</strong></p><span>Plan here. Shop your way.</span></div>
  </main>;
}
