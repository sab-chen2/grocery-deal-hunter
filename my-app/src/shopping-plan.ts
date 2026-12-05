import type { compareOffers } from './compare-offers';
import { parseShoppingList, type ShoppingItem } from './shopping-list.ts';

export const SHOPPING_PLAN_KEY = 'grocery-deal-hunter:shopping-plan:v1';
export type PlanContext = { zip: string; radius: number; coupons: boolean; datasetVersion: string; items: ShoppingItem[] };
export type PlanLine = {
  itemId: string; productId: number; name: string; brand: string; size: string; quantity: number;
  unitCents: number; totalCents: number; couponRequired: boolean; couponCode: string | null; validUntil: string | null;
};
export type PlanStore = {
  id: string; name: string; address: string; distanceMeters: number | null;
  latitude: number | null; longitude: number | null; lines: PlanLine[]; subtotalCents: number;
};
export type PlanDraft = {
  strategy: 'one-store' | 'split'; stores: PlanStore[]; missingProducts: ShoppingItem[];
  coveredProducts: number; requestedProducts: number; stopCount: number; complete: boolean;
  partialSubtotalCents: number; totalCents: number | null; baselineCents: number | null; savingsCents: number | null;
};
// Cached prices are simulated estimates, never trusted server prices. Mission 4 must read through readConfirmedPlan.
export type ShoppingPlan = PlanDraft & {
  version: 1; pricingSource: 'simulated'; complete: true; totalCents: number;
  context: PlanContext; inputKey: string; confirmedAt: string;
};

export function planItemsKey(items: ShoppingItem[]) {
  return JSON.stringify(items.map(item => [item.id, item.productId ?? null, item.quantity]).sort((a, b) => String(a[0]).localeCompare(String(b[0]))));
}
export function planInputKey(context: PlanContext) {
  return JSON.stringify([context.zip, context.radius, context.coupons, context.datasetVersion, planItemsKey(context.items)]);
}

export function reviewShoppingPlan(result: ReturnType<typeof compareOffers>, strategy: PlanDraft['strategy'], storeId?: string): PlanDraft {
  const selected = strategy === 'one-store'
    ? [...result.baskets, ...result.incompleteBaskets].find(basket => String(basket.store.id) === storeId) || result.baskets[0]
    : undefined;
  const assignments = strategy === 'split' ? result.splitOffers : result.bestOffers.map(({ item }) => {
    const line = selected?.lines.find(line => line.item.id === item.id);
    return { item, best: line && selected ? { store: selected.store, ...line } : undefined };
  });
  const grouped = new Map<string, PlanStore>();
  for (const { best } of assignments) {
    if (!best) continue;
    const { store, item, offer, cents, couponApplied } = best;
    const id = String(store.id);
    const group = grouped.get(id) || { id, name: store.name, address: store.address,
      distanceMeters: Number.isFinite(store.distanceMeters) ? store.distanceMeters! : null,
      latitude: Number.isFinite(store.latitude) ? store.latitude : null, longitude: Number.isFinite(store.longitude) ? store.longitude : null,
      lines: [], subtotalCents: 0 };
    group.lines.push({ itemId: item.id, productId: item.productId!, name: offer.name || item.name, brand: offer.brand || '', size: offer.size || item.size || '',
      quantity: item.quantity, unitCents: cents / item.quantity, totalCents: cents, couponRequired: couponApplied,
      couponCode: couponApplied ? offer.coupon?.code || null : null, validUntil: offer.validUntil || null });
    group.subtotalCents += cents;
    grouped.set(id, group);
  }
  const stores = [...grouped.values()].sort((a, b) => a.id.localeCompare(b.id));
  const missingProducts = assignments.filter(line => !line.best).map(line => ({ ...line.item }));
  const requestedProducts = assignments.length;
  const complete = requestedProducts > 0 && missingProducts.length === 0;
  const partialSubtotalCents = stores.reduce((sum, store) => sum + store.subtotalCents, 0);
  const baselineCents = complete && result.baskets.length ? result.baskets[0].total : null;
  return { strategy, stores, missingProducts, requestedProducts, coveredProducts: requestedProducts - missingProducts.length, stopCount: stores.length,
    complete, partialSubtotalCents, totalCents: complete ? partialSubtotalCents : null, baselineCents,
    savingsCents: baselineCents === null ? null : baselineCents - partialSubtotalCents };
}

export function confirmShoppingPlan(draft: PlanDraft, context: PlanContext, confirmedAt = new Date().toISOString()): ShoppingPlan {
  if (!draft.complete || draft.totalCents === null) throw new Error('Only complete plans can be confirmed. Resolve missing products first.');
  const plan = { ...draft, version: 1 as const, pricingSource: 'simulated' as const, complete: true as const,
    totalCents: draft.totalCents, context, inputKey: planInputKey(context), confirmedAt };
  const validated = readConfirmedPlan(JSON.stringify(plan), context);
  if (!validated) throw new Error('This plan is invalid or stale. Review the current comparison again.');
  return validated;
}

const cents = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0;
const string = (value: unknown): value is string => typeof value === 'string' && value.length <= 1000;
const coordinate = (value: unknown, limit: number) => value === null || (typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= limit);

export function readConfirmedPlan(serialized: string | null, context: PlanContext, now = Date.now()): ShoppingPlan | null {
  if (!serialized) return null;
  try {
    const plan: ShoppingPlan = JSON.parse(serialized);
    if (plan.version !== 1 || plan.pricingSource !== 'simulated' || plan.complete !== true || !['one-store', 'split'].includes(plan.strategy)
      || !string(plan.confirmedAt) || !Number.isFinite(Date.parse(plan.confirmedAt)) || !plan.context
      || !/^\d{5}$/.test(plan.context.zip) || ![1, 5, 10].includes(plan.context.radius) || typeof plan.context.coupons !== 'boolean'
      || !string(plan.context.datasetVersion) || !plan.context.datasetVersion || !Array.isArray(plan.context.items) || !plan.context.items.length
      || plan.context.items.length > 200 || !context.datasetVersion || plan.inputKey !== planInputKey(context) || plan.inputKey !== planInputKey(plan.context)) return null;
    const restored = parseShoppingList(JSON.stringify(plan.context.items));
    if (restored.length !== plan.context.items.length || planItemsKey(restored) !== planItemsKey(plan.context.items)
      || restored.some(item => item.productId === undefined)) return null;
    if (!Array.isArray(plan.stores) || !plan.stores.length || plan.stores.length > 200 || !Array.isArray(plan.missingProducts) || plan.missingProducts.length
      || plan.requestedProducts !== restored.length || plan.coveredProducts !== restored.length || plan.stopCount !== plan.stores.length
      || (plan.strategy === 'one-store' && plan.stores.length !== 1) || !cents(plan.totalCents) || plan.partialSubtotalCents !== plan.totalCents) return null;
    const storeIds = new Set<string>(), itemIds = new Set<string>();
    let total = 0;
    for (const store of plan.stores) {
      if (!string(store.id) || !store.id || storeIds.has(store.id) || !string(store.name) || !string(store.address)
        || !(store.distanceMeters === null || (typeof store.distanceMeters === 'number' && Number.isFinite(store.distanceMeters) && store.distanceMeters >= 0))
        || !coordinate(store.latitude, 90) || !coordinate(store.longitude, 180) || !Array.isArray(store.lines) || !store.lines.length || !cents(store.subtotalCents)) return null;
      storeIds.add(store.id);
      let subtotal = 0;
      for (const line of store.lines) {
        const item = restored.find(item => item.id === line.itemId);
        if (!item || itemIds.has(line.itemId) || line.productId !== item.productId || line.quantity !== item.quantity
          || !string(line.name) || !string(line.brand) || !string(line.size) || !cents(line.unitCents) || !cents(line.totalCents)
          || line.totalCents !== line.unitCents * line.quantity || typeof line.couponRequired !== 'boolean'
          || (line.couponRequired && !plan.context.coupons) || !(line.couponCode === null || string(line.couponCode))
          || (!line.couponRequired && line.couponCode !== null)
          || !(line.validUntil === null || (string(line.validUntil) && Date.parse(line.validUntil) > now))) return null;
        itemIds.add(line.itemId); subtotal += line.totalCents;
      }
      if (subtotal !== store.subtotalCents) return null;
      total += subtotal;
    }
    if (itemIds.size !== restored.length || total !== plan.totalCents) return null;
    if (plan.baselineCents === null ? plan.savingsCents !== null : !cents(plan.baselineCents) || plan.savingsCents !== plan.baselineCents - total) return null;
    return plan;
  } catch { return null; }
}
