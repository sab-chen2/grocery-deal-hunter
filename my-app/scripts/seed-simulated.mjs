import { config, parse } from 'dotenv';
import { existsSync, readFileSync } from 'node:fs';
import { createDatabase } from '../src/prisma/db.ts';
import { simulatedSeed } from '../src/simulated-seed.ts';
import { DATASET_VERSION } from '../src/simulated-pricing.ts';

config({ quiet: true });
const localUrl = existsSync('.env.local') ? parse(readFileSync('.env.local')).DATABASE_URL : undefined;
const connection = new URL(process.env.SIMULATED_SEED_DATABASE_URL || localUrl || process.env.DATABASE_URL || 'postgresql://localhost');
if (!['localhost', '127.0.0.1', '[::1]'].includes(connection.hostname) || !/^grocery_pricing_m12_[a-f0-9]{12}$/.test(connection.pathname.slice(1))) throw new Error('Seeding is restricted to an explicitly isolated Mission 1.2 test database.');
const db = createDatabase(connection.toString());
const seed = simulatedSeed();
const same = (row, expected) => Object.entries(expected).every(([key, value]) => key === 'validFrom' || key === 'validUntil' ? (value === null ? row[key] === null : Date.parse(row[key]) === Date.parse(value)) : row[key] === value);
try {
  await db.transaction(async tx => {
    for (const product of seed.products) {
      const row = await tx.orm.public.Product.where({ productId: product.productId }).first();
      if (row && !same(row, product)) throw new Error('Product ID collision: existing product metadata was preserved; seed aborted.');
      if (!row) await tx.orm.public.Product.create(product);
    }
    for (const profile of seed.profiles) {
      const row = await tx.orm.public.PricingProfile.where({ profileId: profile.profileId }).first();
      if (row && !same(row, profile)) throw new Error('Dataset profile drift detected; create a new dataset version.');
      if (!row) await tx.orm.public.PricingProfile.create(profile);
    }
    for (const offer of seed.offers) {
      const row = await tx.orm.public.SimulatedOffer.where({ profileId: offer.profileId, productId: offer.productId }).first();
      if (row && !same(row, offer)) throw new Error('Dataset offer drift detected; create a new dataset version.');
      if (!row) await tx.orm.public.SimulatedOffer.create(offer);
    }
  });
  console.log(JSON.stringify({ datasetVersion: DATASET_VERSION, profiles: seed.profiles.length, products: seed.products.length, offers: seed.offers.length }));
} catch { console.error('Simulated seed failed. No changes committed; inspect local database/schema and dataset ownership.'); process.exitCode = 1; }
finally { await db.close(); }
