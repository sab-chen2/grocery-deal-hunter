'use client';

import { useState } from 'react';
import type { compareOffers } from '../../src/compare-offers';
import { dollars } from '../../src/demo-store';
import { confirmShoppingPlan, reviewShoppingPlan, type PlanContext, type PlanDraft, type ShoppingPlan } from '../../src/shopping-plan';

type Result = ReturnType<typeof compareOffers>;
const money = (cents: number) => dollars(cents / 100);
const distance = (meters: number | null | undefined) => meters != null && Number.isFinite(meters) ? `${(meters / 1609.344).toFixed(2)} miles away (straight-line)` : 'Distance not provided';
function displayAddress(name: string, address: string) {
  const trimmed = address.trim();
  const prefix = name.trim();
  const suffix = trimmed.slice(prefix.length);
  return prefix && trimmed.slice(0, prefix.length).toLowerCase() === prefix.toLowerCase() && /^\s*[,;|\n]/.test(suffix)
    ? suffix.replace(/^[\s,;|]+/, '') : trimmed;
}

export default function ShoppingStrategies({ result, context, weekly, onStrategyChange, confirmed, onConfirm, canSave, disabled }: {
  result: Result; context: PlanContext; weekly: boolean; onStrategyChange: (weekly: boolean) => void;
  confirmed: ShoppingPlan | null; onConfirm: (plan: ShoppingPlan) => void; canSave: boolean; disabled: boolean;
}) {
  const [storeId, setStoreId] = useState<string | undefined>(undefined);
  const [error, setError] = useState('');
  const [visibleBaskets, setVisibleBaskets] = useState(3);
  const selectedId = storeId ?? (confirmed?.strategy === 'one-store' ? confirmed.stores[0].id : undefined);
  const selected = String((result.baskets.find(basket => String(basket.store.id) === selectedId) || result.baskets[0])?.store.id ?? '');
  const draft = reviewShoppingPlan(result, weekly ? 'split' : 'one-store', selected);
  const couponProducts = draft.stores.reduce((count, store) => count + store.lines.filter(line => line.couponRequired).length, 0);
  const shown = Math.max(visibleBaskets, result.baskets.findIndex(basket => String(basket.store.id) === selected) + 1);
  return <section aria-label="Shopping strategy and plan review">
    <div className="comparison-switch" role="group" aria-label="How to compare">
      <button type="button" aria-pressed={!weekly} onClick={() => onStrategyChange(false)}>One store<span>Your whole list, one stop</span></button>
      <button type="button" aria-pressed={weekly} onClick={() => onStrategyChange(true)}>Split &amp; save<span>Best price for each item</span></button>
    </div>
    {confirmed ? <p className="notice" role="status">Confirmed {confirmed.strategy === 'split' ? 'Split & save' : 'One Store'} plan saved: {money(confirmed.totalCents)}, {confirmed.stopCount} {confirmed.stopCount === 1 ? 'stop' : 'stops'}. Confirmed {confirmed.confirmedAt}.</p>
      : <p role="status">No current confirmed plan. Review and confirm again after changing applied comparison inputs.</p>}
    {!canSave && <p role="status">Browser storage is unavailable. Plan confirmation lasts only for this page session and may be lost on refresh.</p>}
    {weekly ? <>
      <p className="section-description">These prices may mean visiting more than one store. Quantities are included in each total. Equal-price choices reuse stores where possible; this is not route optimization or a guarantee of minimum stops.</p>
      <div className="basket-card"><div className="basket-total"><h3>Split shopping total</h3><strong>{draft.complete ? money(draft.totalCents!) : 'Incomplete list'}</strong></div><PlanTotals draft={draft} /></div>
      {result.splitOffers.map(({ item, best }) => <article className="weekly-row" key={item.id}><div><h3>{item.name}</h3><p>{item.quantity} × {item.size}</p>{best && <p>{best.store.name} · {best.store.address}</p>}{best?.couponApplied && <small className="coupon-note">Simulated coupon required{best.offer.coupon?.code ? `: ${best.offer.coupon.code}` : ''}</small>}</div><strong className="line-total">{best ? money(best.cents) : 'Unavailable'}</strong></article>)}
    </> : <>
      <div role="radiogroup" aria-label="Complete One Store baskets">
        {result.baskets.slice(0, shown).map((basket, index) => <article className={`basket-card ${index === 0 ? 'best-basket' : ''} ${selected === String(basket.store.id) ? 'selected-basket' : ''}`} key={basket.store.id}>
          <label className="basket-select">
            <input type="radio" name="one-store-basket" value={String(basket.store.id)} checked={selected === String(basket.store.id)} onChange={() => setStoreId(String(basket.store.id))} />
            <span className="basket-select-content">
              <span className="basket-heading"><span className="eyebrow">{index === 0 ? 'YOUR LOWEST COMPLETE BASKET' : 'ANOTHER GOOD OPTION'}</span><span>{basket.lines.length} / {result.bestOffers.length} products</span></span>
              <span className="basket-total"><span><strong className="store-name">{basket.store.name}</strong><span className="basket-address">{displayAddress(basket.store.name, basket.store.address)}</span><span className="basket-distance">{distance(basket.store.distanceMeters)}</span></span><span><strong>{money(basket.total)}</strong><small>estimated total · 1 stop</small></span></span>
              <span className="basket-selection-status">{selected === String(basket.store.id) ? 'Selected store' : 'Select this store'}</span>
            </span>
          </label>
          <details open={index === 0}><summary>What’s in this basket — {basket.store.name}</summary><ul>{basket.lines.map(line => <li key={line.item.id}><span>{line.item.quantity} × {line.item.name}<small>{line.offer.brand} · {line.offer.size}{line.couponApplied ? ` · Simulated coupon required${line.offer.coupon?.code ? `: ${line.offer.coupon.code}` : ''}` : ''}</small></span><strong>{money(line.cents)}</strong></li>)}</ul></details>
        </article>)}
      </div>
      {shown < result.baskets.length && <button className="text-button" type="button" onClick={() => setVisibleBaskets(shown + 3)}>Show more complete baskets</button>}
      {!result.baskets.length && <p className="notice">No single store has every listed item. Review partial coverage below or try Split &amp; save.</p>}
      <IncompleteBaskets baskets={result.incompleteBaskets} requested={result.bestOffers.length} />
    </>}
    <section className="plan-review" aria-labelledby="plan-review-title">
      <div className="plan-summary-heading">
        <div><p className="eyebrow">SHOPPING PLAN SUMMARY</p><h3 id="plan-review-title">{weekly ? 'Split & save' : 'One Store'}</h3></div>
        <div className="plan-summary-total"><span>{draft.complete ? 'Estimated total' : 'Incomplete plan'}</span><strong>{draft.complete ? money(draft.totalCents!) : 'Total unavailable'}</strong>{!draft.complete && <small>Partial subtotal: {money(draft.partialSubtotalCents)}</small>}</div>
      </div>
      <ul className="plan-summary-stores">{draft.stores.map(store => <li key={store.id}><strong>{store.name}</strong><span title={displayAddress(store.name, store.address)}>{displayAddress(store.name, store.address).split(',').map(part => part.trim()).filter(Boolean).slice(0, 2).join(', ') || 'Address not provided'}</span>{draft.stopCount === 1 && <small>{distance(store.distanceMeters)}</small>}</li>)}</ul>
      <div className="plan-summary-meta"><span>{draft.coveredProducts}/{draft.requestedProducts} products covered</span><span>{draft.stopCount} {draft.stopCount === 1 ? 'store stop' : 'store stops'}</span><span>{couponProducts} {couponProducts === 1 ? 'product requires' : 'products require'} coupons</span></div>
      {draft.complete && draft.baselineCents !== null && draft.savingsCents !== null && draft.savingsCents > 0 && <p className="plan-summary-savings">Save {money(draft.savingsCents)} compared with the cheapest complete one-store basket.</p>}
      {!weekly && !selected && <p role="status">No complete basket is selected. Try Split &amp; save or adjust your list or location.</p>}
      {!draft.complete && <p className="notice" role="status">Incomplete plan. Missing products: {draft.missingProducts.map(item => `${item.name} (Qty ${item.quantity})`).join(', ') || 'Add products to your list'}. Only complete plans can be confirmed.</p>}
      <p className="fine-print">Simulated prices, discounts and availability. Not actual retailer offers or confirmed stock. Estimates exclude tax and travel.</p>
      {disabled && <p role="status">Apply or cancel location changes before confirming a plan. Your previously confirmed plan remains tied to the applied location.</p>}
      {error && <p role="alert">{error}</p>}
      <button type="button" className="plan-confirm-button" disabled={!draft.complete || disabled} onClick={() => {
        try { onConfirm(confirmShoppingPlan(draft, context)); setError(''); }
        catch (failure) { setError(failure instanceof Error ? failure.message : 'Unable to confirm plan.'); }
      }}>Use This Plan</button>
    </section>
  </section>;
}

export function PlanTotals({ draft }: { draft: PlanDraft }) {
  return <div className="plan-totals">
    <p>{draft.complete ? 'Complete plan' : 'Incomplete plan'} · {draft.coveredProducts}/{draft.requestedProducts} products ({draft.requestedProducts ? Math.round(draft.coveredProducts / draft.requestedProducts * 100) : 0}% coverage) · {draft.stopCount} {draft.stopCount === 1 ? 'store stop' : 'store stops'}</p>
    <p>{draft.complete ? `Estimated total: ${money(draft.totalCents!)}` : `Partial subtotal: ${money(draft.partialSubtotalCents)}. A complete total is unavailable.`}</p>
    <p>{draft.savingsCents === null ? 'Savings unavailable: no comparable complete-basket baseline.' : draft.savingsCents < 0 ? `${money(-draft.savingsCents)} more than the cheapest complete one-store basket.` : `Save ${money(draft.savingsCents)} compared with the cheapest complete one-store basket (${money(draft.baselineCents!)}).`}</p>
  </div>;
}

export function IncompleteBaskets({ baskets, requested }: { baskets: Result['incompleteBaskets']; requested: number }) {
  const [page, setPage] = useState(0);
  const last = Math.max(0, Math.ceil(baskets.length / 10) - 1);
  const current = Math.min(page, last);
  if (!baskets.length) return null;
  return <details className="incomplete-baskets"><summary>Incomplete baskets ({baskets.length}) — excluded from complete-basket ranking</summary>
    {baskets.slice(current * 10, current * 10 + 10).map(basket => <article className="basket-card" key={basket.store.id}>
      <h3>{basket.store.name}</h3><p>{displayAddress(basket.store.name, basket.store.address)}</p><p>{distance(basket.store.distanceMeters)}</p>
      <p>{basket.lines.length}/{requested} products ({Math.round(basket.lines.length / requested * 100)}% coverage) · Partial subtotal {money(basket.total)}</p>
      <p>Missing: {basket.missingItems.map(item => `${item.name} (Qty ${item.quantity})`).join(', ')}</p>
    </article>)}
    {baskets.length > 10 && <div className="offer-pagination" role="group" aria-label="Incomplete basket pages">
      <button type="button" disabled={current === 0} onClick={() => setPage(current - 1)}>Previous baskets</button><span>Page {current + 1} of {last + 1}</span><button type="button" disabled={current === last} onClick={() => setPage(current + 1)}>Next baskets</button>
    </div>}
  </details>;
}
