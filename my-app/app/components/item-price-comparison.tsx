'use client';

import { useState } from 'react';
import { compareStoreIdentity, type compareOffers } from '../../src/compare-offers';
import { dollars, type ProductOffer } from '../../src/demo-store';

type Result = ReturnType<typeof compareOffers>;
type CatalogProduct = Pick<ProductOffer, 'productId' | 'name' | 'brand' | 'size'>;
const PAGE_SIZE = 10;

export default function ItemPriceComparison({ result, zip, products }: {
  result: Result;
  zip: string;
  products: CatalogProduct[];
}) {
  return <section className="item-comparison" aria-labelledby="item-comparison-title">
    <h2 id="item-comparison-title">Your items, store by store</h2>
    <p>Compare nearby stores for ZIP {zip}. Simulated prices are per package; differences include your chosen quantity. Discounts and availability are simulated, not retailer data.</p>
    {!result.bestOffers.length && <p role="status">Your list is empty. Add products using Edit list to compare prices.</p>}
    {!!result.bestOffers.length && !result.listings.length && <p role="status">No stores found for this location. Try another ZIP or radius.</p>}
    <div className="comparison-cards">{result.bestOffers.map(({ item }, index) => <ProductComparisonCard
      key={item.id} item={item} listings={result.listings}
      product={products.find(product => product.productId === item.productId)} initiallyOpen={index === 0}
    />)}</div>
    <p className="fine-print">Real store locations with simulated database prices and availability. Unavailable means no eligible simulated offer, not confirmed out of stock. Estimates exclude tax and travel.</p>
  </section>;
}

export function ProductComparisonCard({ item, listings, product, initiallyOpen }: {
  item: Result['bestOffers'][number]['item'];
  listings: Result['listings'];
  product?: CatalogProduct;
  initiallyOpen: boolean;
}) {
  const [open, setOpen] = useState(initiallyOpen);
  const [page, setPage] = useState(0);
  const rows = listings.map(({ store, lines }) => ({ store, line: lines.find(line => line.item.id === item.id) }))
    .sort((a, b) => {
      if (a.line && b.line) return a.line.cents - b.line.cents || compareStoreIdentity(a.store, b.store);
      if (a.line || b.line) return a.line ? -1 : 1;
      return compareStoreIdentity(a.store, b.store);
    });
  const best = rows[0]?.line;
  const metadata = product || best?.offer;
  const lastPage = Math.max(0, Math.ceil(rows.length / PAGE_SIZE) - 1);
  const currentPage = Math.min(page, lastPage);
  const start = currentPage * PAGE_SIZE;
  const visible = rows.slice(start, start + PAGE_SIZE);
  const title = product?.name || item.name;

  return <details className="product-comparison-card" open={open} onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>
      <span className="comparison-product"><strong>{title}</strong><span>{metadata?.brand || 'Brand not provided'} · {metadata?.size || item.size || 'Package size not provided'} · Qty: {item.quantity}</span><small>Simulated prices & availability</small></span>
      <span className="comparison-lowest">{best ? <><strong>{dollars(best.cents / item.quantity / 100)} per package</strong><span>Lowest at {rows[0].store.name}</span>{best.couponApplied && <small>Simulated coupon required</small>}</> : <strong>No eligible simulated price</strong>}</span>
    </summary>
    {open && <div className="comparison-card-body">
      {!best && <p role="status">Unavailable: no eligible simulated offer for this product. Missing prices are not included in totals.</p>}
      {!!rows.length && <>
        <p className="offer-count" role="status">Showing stores {start + 1}–{start + visible.length} of {rows.length}. Eligible offers sorted by price; unavailable listings follow.</p>
        <ul className="comparison-offers">{visible.map(({ store, line }) => <li key={store.id}>
          <div><strong>{store.name}</strong><p>{store.address || 'Address not provided'}</p><p>{store.distanceMeters !== undefined && Number.isFinite(store.distanceMeters) ? `${(store.distanceMeters / 1609.344).toFixed(2)} miles away · Straight-line distance` : 'Distance not provided'}</p></div>
          <div className="comparison-offer-price">{line ? <>
            <strong>{dollars(line.cents / item.quantity / 100)} per package</strong>
            <p>{dollars(line.cents / 100)} for {item.quantity}</p>
            <p>{line.cents === best!.cents ? 'Lowest price' : `${dollars((line.cents - best!.cents) / 100)} more than lowest`}</p>
            {line.couponApplied && <p>Simulated coupon required{line.offer.coupon?.code ? `: ${line.offer.coupon.code}` : ''}</p>}
            {line.offer.validUntil && <p>Simulated offer ends: {line.offer.validUntil}</p>}
          </> : <p>Unavailable — no eligible simulated price</p>}</div>
        </li>)}</ul>
        {rows.length > PAGE_SIZE && <div className="offer-pagination" role="group" aria-label={`Store offer pages for ${title}`}>
          <button type="button" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>Previous stores</button>
          <span>Page {currentPage + 1} of {lastPage + 1}</span>
          <button type="button" disabled={currentPage === lastPage} onClick={() => setPage(currentPage + 1)}>Next stores</button>
        </div>}
      </>}
    </div>}
  </details>;
}
