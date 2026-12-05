'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { compareStoreIdentity, type compareOffers } from '../../src/compare-offers';
import { dollars, type ProductOffer } from '../../src/demo-store';
import { productImagePath, PRODUCT_PLACEHOLDER } from '../../src/product-images';

type Result = ReturnType<typeof compareOffers>;
type CatalogProduct = Pick<ProductOffer, 'productId' | 'name' | 'brand' | 'size'>;
const PAGE_SIZE = 10;
const money = (cents: number) => dollars(cents / 100);
const distance = (meters?: number) => meters !== undefined && Number.isFinite(meters) ? `${(meters / 1609.344).toFixed(2)} mi` : 'Distance unknown';
function addressWithoutName(name: string, address: string) {
  const text = address.trim(), prefix = name.trim(), suffix = text.slice(prefix.length);
  return prefix && text.slice(0, prefix.length).toLowerCase() === prefix.toLowerCase() && /^\s*[,;|\n]/.test(suffix)
    ? suffix.replace(/^[\s,;|]+/, '') : text || 'Address not provided';
}

export default function ItemPriceComparison({ result, zip, products }: { result: Result; zip: string; products: CatalogProduct[] }) {
  return <section className="item-comparison" aria-labelledby="item-comparison-title">
    <div className="individual-heading"><div><p className="eyebrow">A CLOSER LOOK AT YOUR LIST</p><h2 id="item-comparison-title">Compare Individual Prices</h2></div><span className="simulation-badge">Simulated prices &amp; availability</span></div>
    <p>Lowest eligible package prices near ZIP {zip}. Quantities and your coupon preference are included.</p>
    {!result.bestOffers.length && <p role="status">Your list is empty. Add products using Edit list to compare prices.</p>}
    {!!result.bestOffers.length && !result.listings.length && <p role="status">No stores found for this location. Try another ZIP or radius.</p>}
    <div className="comparison-cards">{result.bestOffers.map(({ item }) => <ProductComparisonCard key={item.id} item={item} listings={result.listings} product={products.find(product => product.productId === item.productId)} />)}</div>
    <p className="fine-print">Real store locations; prices, discounts and availability are simulated, not actual retailer offers or confirmed stock. Missing prices never count as zero. Estimates exclude tax and travel. Generic illustrations by <a href="https://openmoji.org/">OpenMoji</a> (<a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>); <a href="/products/SOURCES.md">image sources and conversion notes</a>.</p>
  </section>;
}

export function ProductComparisonCard({ item, listings, product }: { item: Result['bestOffers'][number]['item']; listings: Result['listings']; product?: CatalogProduct }) {
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(0);
  const [unavailable, setUnavailable] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (open && !dialog.current?.open) dialog.current?.showModal(); }, [open]);
  const rows = listings.map(({ store, lines }) => ({ store, line: lines.find(line => line.item.id === item.id) }))
    .sort((a, b) => {
      if (a.line && b.line) return a.line.cents - b.line.cents || compareStoreIdentity(a.store, b.store);
      if (a.line || b.line) return a.line ? -1 : 1;
      return compareStoreIdentity(a.store, b.store);
    });
  const eligible = rows.filter(row => row.line);
  const missing = rows.filter(row => !row.line);
  const best = eligible[0]?.line;
  const metadata = product || best?.offer;
  const title = product?.name || item.name;
  const viewed = unavailable ? missing : eligible;
  const lastPage = Math.max(0, Math.ceil(viewed.length / PAGE_SIZE) - 1);
  const currentPage = Math.min(page, lastPage);
  const start = currentPage * PAGE_SIZE;
  const visible = viewed.slice(start, start + PAGE_SIZE);
  const dialogId = `individual-offers-${item.id}`;

  return <article className="product-comparison-card">
    <div className="comparison-image"><Image src={imageFailed ? PRODUCT_PLACEHOLDER : productImagePath(item.productId)} alt={imageFailed || productImagePath(item.productId) === PRODUCT_PLACEHOLDER ? `Product image placeholder for ${title}` : `Generic illustration for ${title}`} width={384} height={384} sizes="(max-width: 600px) 90vw, (max-width: 1000px) 45vw, 30vw" onError={() => setImageFailed(true)} /></div>
    <div className="comparison-card-content">
      <div className="comparison-product"><h3>{title}</h3><p>{metadata?.brand || 'Brand not provided'} · {metadata?.size || item.size || 'Package size not provided'}</p><span className="quantity-badge">Qty: {item.quantity}</span></div>
      <div className="comparison-lowest">{best ? <><strong>{money(best.cents / item.quantity)}</strong><span> per package</span>{item.quantity > 1 && <p>{money(best.cents)} for {item.quantity}</p>}</> : <p>No eligible simulated price</p>}</div>
      <ol className="top-store-offers" aria-label={`Top eligible offers for ${title}`}>{eligible.slice(0, 3).map(({ store, line }) => <li key={store.id}><span className="compact-store"><strong>{store.name}</strong><small>{distance(store.distanceMeters)}{line!.couponApplied && <span className="coupon-badge" title="Coupon required" aria-label="Coupon required">Coupon</span>}</small></span><strong>{money(line!.cents / item.quantity)}</strong></li>)}</ol>
      {!best && <p className="compact-missing" role="status">Unavailable: no eligible simulated offer. Missing prices are not included in totals.</p>}
      {missing.length > 0 && <p className="compact-missing">{missing.length} {missing.length === 1 ? 'store without an eligible price' : 'stores without eligible prices'}</p>}
      <button className="compare-more-button" type="button" disabled={!rows.length} aria-haspopup="dialog" aria-expanded={open} aria-controls={dialogId} onClick={() => { setPage(0); setUnavailable(false); setOpen(true); }}>Compare More Stores<span aria-hidden="true">↗</span></button>
    </div>
    <dialog ref={dialog} id={dialogId} className="individual-offer-dialog" aria-labelledby={`${dialogId}-title`} onClose={() => setOpen(false)} onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
      {open && <div className="individual-offer-content">
        <div className="individual-heading"><div><p className="eyebrow">FULL STORE COMPARISON</p><h3 id={`${dialogId}-title`}>{title}</h3></div><button type="button" className="text-button" onClick={() => dialog.current?.close()}>Close comparison</button></div>
        <p>{metadata?.brand || 'Brand not provided'} · {metadata?.size || item.size || 'Package size not provided'} · Qty: {item.quantity}</p>
        <p className="fine-print">Simulated prices, coupons and availability. Not confirmed retailer stock. Distances are straight-line; estimates exclude tax and travel.</p>
        <div className="offer-view-switch" role="group" aria-label="Offer availability"><button type="button" aria-pressed={!unavailable} onClick={() => { setUnavailable(false); setPage(0); }}>Eligible offers ({eligible.length})</button><button type="button" aria-pressed={unavailable} onClick={() => { setUnavailable(true); setPage(0); }}>Unavailable ({missing.length})</button></div>
        {!viewed.length ? <p role="status">{unavailable ? 'No unavailable listings.' : 'No eligible simulated offers. Missing prices are not included in totals.'}</p> : <>
          <p className="offer-count" role="status">Showing {unavailable ? 'unavailable stores' : 'eligible offers'} {start + 1}–{start + visible.length} of {viewed.length}.</p>
          <ul className="comparison-offers">{visible.map(({ store, line }) => <li key={store.id}><div><strong>{store.name}</strong><p>{addressWithoutName(store.name, store.address)}</p><p>{distance(store.distanceMeters)} away · Straight-line distance</p></div><div className="comparison-offer-price">{line ? <><strong>{money(line.cents / item.quantity)} per package</strong><p>{money(line.cents)} for {item.quantity}</p><p>{line.cents === best!.cents ? 'Lowest price' : `${money(line.cents - best!.cents)} more than lowest`}</p>{line.couponApplied && <p>Simulated coupon required{line.offer.coupon?.code ? `: ${line.offer.coupon.code}` : ''}</p>}{line.offer.validUntil && <p>Simulated offer ends: {line.offer.validUntil}</p>}</> : <p>Unavailable — no eligible simulated price</p>}</div></li>)}</ul>
          {viewed.length > PAGE_SIZE && <div className="offer-pagination" role="group" aria-label={`Store offer pages for ${title}`}><button type="button" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>Previous stores</button><span>Page {currentPage + 1} of {lastPage + 1}</span><button type="button" disabled={currentPage === lastPage} onClick={() => setPage(currentPage + 1)}>Next stores</button></div>}
        </>}
      </div>}
    </dialog>
  </article>;
}
