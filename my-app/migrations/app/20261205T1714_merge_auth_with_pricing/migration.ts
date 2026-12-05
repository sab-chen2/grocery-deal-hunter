#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/83f1876d9af75fcfa226b355ab0ec92611ddb2e58b52ab63a80269dd704f860b/contract';
import startContract from '../../snapshots/83f1876d9af75fcfa226b355ab0ec92611ddb2e58b52ab63a80269dd704f860b/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/98e2bd4135ed588c7993f7dd2dd3e0ec71d315ee312269c4d2f333518c6345c3/contract';
import endContract from '../../snapshots/98e2bd4135ed588c7993f7dd2dd3e0ec71d315ee312269c4d2f333518c6345c3/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit, primaryKey } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'RateLimit',
        columns: [
          col('attempts', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('expiresAt', 'timestamptz', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-string@1' },
          }),
          col('keyHash', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('policy', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('rateLimitId', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('windowStart', 'timestamptz', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-string@1' },
          }),
        ],
        constraints: [primaryKey(['rateLimitId'])],
      }),
      this.addColumn({
        schema: 'public',
        table: 'Session',
        column: col('tokenHash', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'User',
        column: col('passwordHash', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addUnique({
        schema: 'public',
        table: 'RateLimit',
        constraint: 'RateLimit_keyHash_policy_key',
        columns: ['keyHash', 'policy'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Session',
        constraint: 'Session_tokenHash_key',
        columns: ['tokenHash'],
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
