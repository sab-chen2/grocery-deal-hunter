import 'dotenv/config';
import { Client } from 'pg';
import { randomBytes, createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { writeFileSync, existsSync } from 'node:fs';
import assert from 'node:assert/strict';
import { createDatabase } from '../src/prisma/db.ts';
import { prismaPricingRepository } from '../src/server/pricing-repository.ts';

// This command always creates a new empty DB. It never migrates the configured database.
const original = new URL(process.env.DATABASE_URL || 'postgresql://localhost');
if (!['localhost', '127.0.0.1', '[::1]'].includes(original.hostname)) throw new Error('Isolated verification requires a local PostgreSQL server.');
const name = `grocery_pricing_m12_${randomBytes(6).toString('hex')}`;
const maintenanceUrl = new URL(original); maintenanceUrl.pathname = '/postgres';
const target = new URL(original); target.pathname = `/${name}`;
const maintenance = new Client({ connectionString: maintenanceUrl.toString(), connectionTimeoutMillis: 5000 });
let db;
let check;
const run = (args) => {
  const result = spawnSync(process.execPath, args, { cwd: process.cwd(), env: { ...process.env, DATABASE_URL: target.toString(), SIMULATED_SEED_DATABASE_URL: target.toString() }, encoding: 'utf8', timeout: 120000 });
  if (result.status !== 0) {
    const password = decodeURIComponent(original.password);
    let output = `${result.stdout || ''}\n${result.stderr || ''}`.replaceAll(target.toString(), '[database]').replaceAll(original.toString(), '[database]');
    if (password) output = output.replaceAll(password, '[redacted]');
    throw new Error(output.slice(-5000));
  }
  return result.stdout;
};
try {
  await maintenance.connect();
  const { rows } = await maintenance.query('SELECT version() AS version');
  await maintenance.query(`CREATE DATABASE "${name}"`);
  console.log(JSON.stringify({ isolatedDatabase: name, newlyCreated: true, server: rows[0].version.split(',')[0] }));
  run(['node_modules/prisma/dist/prisma.js', 'db', 'migrate']);
  db = createDatabase(target.toString());
  // Existing unrelated products are deliberately preserved by both seed runs.
  await db.orm.public.Product.create({ productId: 123456789, name: 'Existing unrelated product', brand: 'Preserve', category: 'Test', size: '1', unit: 'count' });
  run(['--experimental-strip-types', 'scripts/seed-simulated.mjs']);
  const digest = async () => {
    const profiles = await db.orm.public.PricingProfile.orderBy(row => row.profileId.asc()).all();
    const offers = await db.orm.public.SimulatedOffer.orderBy(row => row.profileId.asc()).orderBy(row => row.productId.asc()).all();
    const products = await db.orm.public.Product.orderBy(row => row.productId.asc()).all();
    return { profiles: profiles.length, offers: offers.length, products: products.length, hash: createHash('sha256').update(JSON.stringify({ profiles, offers, products })).digest('hex') };
  };
  const first = await digest();
  run(['--experimental-strip-types', 'scripts/seed-simulated.mjs']);
  const second = await digest();
  assert.deepEqual(second, first);
  assert.equal(second.profiles, 20);
  const dataset = await prismaPricingRepository(db).readDataset();
  assert.equal(dataset.products.length, 15);
  const preserved = await db.orm.public.Product.where({ productId: 123456789 }).first();
  assert.equal(preserved.brand, 'Preserve');
  check = new Client({ connectionString: target.toString(), connectionTimeoutMillis: 5000 }); await check.connect();
  for (const sql of [
    `INSERT INTO "PricingProfile" VALUES ('simulated-v1','bad','bad',20)`,
    `INSERT INTO "SimulatedOffer" ("profileId","productId","regularCents","available") VALUES ('missing',-91000,100,true)`,
    `INSERT INTO "SimulatedOffer" ("profileId","productId","regularCents","available") VALUES ('simulated-v1:00',123456788,100,true)`,
    `UPDATE "SimulatedOffer" SET "regularCents" = -1 WHERE "profileId"='simulated-v1:00'`,
    `UPDATE "PricingProfile" SET "profileIndex"=0 WHERE "profileId"='simulated-v1:01'`,
  ]) await assert.rejects(check.query(sql), error => ['23503', '23505', '23514'].includes(error.code));
  const stores = await check.query('SELECT count(*)::int AS count FROM "Store"');
  assert.equal(stores.rows[0].count, 0);
  if (!existsSync('.env.local')) {
    writeFileSync('.env.local', `# Newly created isolated Mission 1.2 development database.\nDATABASE_URL=${JSON.stringify(target.toString())}\n`, { flag: 'wx' });
    console.log('Configured ignored .env.local for the new isolated database; original .env unchanged.');
  } else console.log('Existing .env.local preserved. Select the newly created database explicitly for app verification.');
  console.log(JSON.stringify({ ...second, prismaProducts: dataset.products.length, seedIdempotent: true, existingProductPreserved: true, constraintsVerified: true, fictionalStoreRows: 0 }));
} catch (error) {
  // Driver errors may include credentials; report only safe SQLSTATE unless a sanitized CLI result.
  console.error(error?.code ? `Local verification failed (SQLSTATE ${error.code}).` : `Local verification failed: ${error.message.startsWith('{') ? 'Prisma command failed.' : error.message}`);
  process.exitCode = 1;
} finally { if (check) await check.end(); if (db) await db.close(); await maintenance.end(); }
