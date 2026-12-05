import type { StoreDiscoveryProvider } from '../store-discovery.ts';
import { discoverStores } from '../store-discovery.ts';
import { DATASET_VERSION, priceDiscoveredStores } from '../simulated-pricing.ts';
import type { PricingRepository } from './pricing-repository';

export async function loadSimulatedPricing(repository: PricingRepository, provider: StoreDiscoveryProvider, zip: string, radius: number, signal: AbortSignal) {
  const [dataset, discovery] = await Promise.all([repository.readDataset(), discoverStores(provider, zip, radius, signal)]);
  return { ...discovery, stores: priceDiscoveredStores(discovery.stores, dataset.products, dataset.offers),
    products: dataset.products.map(product => ({ ...product, size: `${product.size || '1'} ${product.unit}` })),
    pricingSource: 'simulated' as const, datasetVersion: DATASET_VERSION };
}
