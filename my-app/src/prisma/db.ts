import 'dotenv/config';
import postgres from '@prisma/orm-postgres/runtime';
import type { Contract } from './contract.d';
import contractJson from './contract.json' with { type: 'json' };

export function createDatabase(url: string) { return postgres<Contract>({ contractJson, url }); }
let database: ReturnType<typeof createDatabase> | undefined;
export function getDatabase() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('Database pricing is not configured.');
  return database ??= createDatabase(url);
}
