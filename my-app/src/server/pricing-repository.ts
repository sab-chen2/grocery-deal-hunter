import type { createDatabase } from '../prisma/db';
import { DATASET_VERSION, PROFILE_COUNT, profileId, type CatalogProduct, type SimulatedOfferRow } from '../simulated-pricing.ts';

export type PricingDataset = { products: CatalogProduct[]; offers: SimulatedOfferRow[] };
export interface PricingRepository { readDataset(): Promise<PricingDataset> }

export function prismaPricingRepository(database: Pick<ReturnType<typeof createDatabase>, 'orm'>): PricingRepository {
  return {
    async readDataset() {
      const profiles = await database.orm.public.PricingProfile.where({ datasetVersion: DATASET_VERSION }).all();
      if (profiles.length !== PROFILE_COUNT || profiles.some(row => row.profileId !== profileId(row.profileIndex))) throw new Error('The simulated pricing dataset is incomplete.');
      const offers = await database.orm.public.SimulatedOffer.where(row => row.profileId.in(profiles.map(profile => profile.profileId))).all();
      if (!offers.length) throw new Error('No simulated offers are configured.');
      const productIds = [...new Set(offers.map(row => row.productId))];
      const products = await database.orm.public.Product.where(row => row.productId.in(productIds)).all();
      if (products.length !== productIds.length) throw new Error('The simulated product catalog is incomplete.');
      return { products, offers };
    },
  };
}
