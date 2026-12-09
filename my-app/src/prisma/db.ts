import 'dotenv/config';
import postgres from '@prisma/orm-postgres/runtime';
import { Pool } from 'pg';
import { FixieStream, getFixieProxy } from '../lib/fixie-socks.ts';
import type { Contract } from './contract.d';
import contractJson from './contract.json' with { type: 'json' };

export function createDatabase(url: string) {
  const proxy = getFixieProxy();
  if (!proxy) return postgres<Contract>({ contractJson, url });

  const connectionString = new URL(url);
  connectionString.searchParams.set('sslmode', 'verify-full');
  const pg = new Pool({
    connectionString: connectionString.href,
    connectionTimeoutMillis: 10000,
    stream: () => new FixieStream(proxy),
  });
  return postgres<Contract>({ contractJson, pg });
}
let database: ReturnType<typeof createDatabase> | undefined;
export function getDatabase() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('Database pricing is not configured.');
  return database ??= createDatabase(url);
}

// Keep develop's auth/health imports compatible while constructing the shared client lazily.
export const db = { get orm() { return getDatabase().orm; } };
