import { createHash } from 'node:crypto';
import type { ProductOffer } from './demo-store';
import type { NearbyStore } from './store-discovery';

export const DATASET_VERSION = 'simulated-v1';
export const PROFILE_COUNT = 20;
export const profileId = (index: number) => `${DATASET_VERSION}:${String(index).padStart(2, '0')}`;

export function assignPricingProfile(storeId: string, datasetVersion = DATASET_VERSION) {
  if (!storeId || !storeId.includes(':') || !datasetVersion) throw new Error('A provider-scoped store ID and dataset are required.');
  const hash = createHash('sha256').update(`${datasetVersion}\0${storeId}`, 'utf8').digest('hex');
  return `${datasetVersion}:${String(Number(BigInt(`0x${hash}`) % BigInt(PROFILE_COUNT))).padStart(2, '0')}`;
}

export type SimulatedOfferRow = {
  profileId: string; productId: number; regularCents: number; saleCents: number | null;
  couponCents: number | null; couponCode: string | null; available: boolean;
  validFrom: string | null; validUntil: string | null;
};
export type CatalogProduct = { productId: number; name: string; brand: string; category: string; size: string | null; unit: string };
export type PricedStore = NearbyStore & { products: ProductOffer[]; profileId: string; datasetVersion: string; pricingSource: 'simulated' };

export function simulatedProduct(product: CatalogProduct, row: SimulatedOfferRow, now = Date.now()): ProductOffer | null {
  const cents = [row.regularCents, row.saleCents, row.couponCents].filter(value => value !== null);
  if (!row.available || cents.some(value => !Number.isSafeInteger(value) || value < 0)) return null;
  if ((row.validFrom && !(Date.parse(row.validFrom) <= now)) || (row.validUntil && !(Date.parse(row.validUntil) > now))) return null;
  const price = row.saleCents ?? row.regularCents;
  if (price > row.regularCents || (row.couponCents !== null && (row.couponCents > price || !row.couponCode))) return null;
  return { productId: product.productId, name: product.name, brand: product.brand, category: product.category,
    size: `${product.size || '1'} ${product.unit}`, regularPrice: row.regularCents / 100, price: price / 100,
    onSale: price < row.regularCents, validUntil: row.validUntil,
    coupon: row.couponCents === null ? null : { code: row.couponCode, price: row.couponCents / 100 },
    simulated: true, available: true };
}

export function priceDiscoveredStores(stores: NearbyStore[], products: CatalogProduct[], offers: SimulatedOfferRow[], now = Date.now()): PricedStore[] {
  const catalog = new Map(products.map(product => [product.productId, product]));
  const grouped = new Map<string, ProductOffer[]>();
  for (const row of offers) {
    const product = catalog.get(row.productId);
    const offer = product && simulatedProduct(product, row, now);
    if (offer) { const list = grouped.get(row.profileId) || []; list.push(offer); grouped.set(row.profileId, list); }
  }
  return stores.map(store => {
    const assigned = assignPricingProfile(store.id);
    return { ...store, products: grouped.get(assigned) || [], profileId: assigned, datasetVersion: DATASET_VERSION, pricingSource: 'simulated' };
  });
}
