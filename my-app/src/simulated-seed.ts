import data from './mock-data.json' with { type: 'json' };
import { DATASET_VERSION, PROFILE_COUNT, profileId } from './simulated-pricing.ts';

// Offline seed/test input only. Active pricing endpoints never import this module.
export function simulatedSeed() {
  const products = data.products.map(({ productId, name, brand, category, size, unit }) => ({ productId, name, brand, category, size, unit }));
  const profiles = Array.from({ length: PROFILE_COUNT }, (_, profileIndex) => ({ profileId: profileId(profileIndex), profileIndex, datasetVersion: DATASET_VERSION, label: `Simulated profile ${profileIndex + 1}` }));
  const offers = profiles.flatMap((profile, i) => products.flatMap((product, p) => {
    if (i > 0 && (i + p) % 17 === 0) return [];
    const regularCents = Math.round(data.products[p].prices[0] * 100) + i * 7 + ((i * 11 + p * 3) % 29);
    const saleCents = (i + p) % 4 === 0 ? Math.max(0, regularCents - 30 - i) : null;
    const couponCents = (i + p) % 7 === 0 ? Math.max(0, (saleCents ?? regularCents) - 20) : null;
    return [{ profileId: profile.profileId, productId: product.productId, regularCents, saleCents, couponCents,
      couponCode: couponCents === null ? null : `SIM-${i}-${p}`, available: i === 0 || (i + p) % 11 !== 0,
      validFrom: i > 0 && (i + p) % 23 === 0 ? '2099-01-01 00:00:00+00' : '2026-01-01 00:00:00+00',
      validUntil: i > 0 && (i + p) % 19 === 0 ? '2026-02-01 00:00:00+00' : null }];
  }));
  return { products, profiles, offers };
}
