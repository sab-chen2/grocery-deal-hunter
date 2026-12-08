#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/290eb7c12ac283cb52db859844d2ed9f160c7b2698da4f6e599bf8dd3c9cefa9/contract';
import endContract from '../../snapshots/290eb7c12ac283cb52db859844d2ed9f160c7b2698da4f6e599bf8dd3c9cefa9/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/98e2bd4135ed588c7993f7dd2dd3e0ec71d315ee312269c4d2f333518c6345c3/contract';
import startContract from '../../snapshots/98e2bd4135ed588c7993f7dd2dd3e0ec71d315ee312269c4d2f333518c6345c3/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  checkExpression,
  col,
  fn,
  primaryKey,
} from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'EmailVerificationToken',
        columns: [
          col('createdAt', 'timestamptz', {
            notNull: true,
            default: fn('now()'),
            codecRef: { codecId: 'pg/timestamptz-string@1' },
          }),
          col('expiresAt', 'timestamptz', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-string@1' },
          }),
          col('tokenHash', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('userId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [
          primaryKey(['userId']),
          checkExpression('email_verification_expiry_ba6ba4ee', '"expiresAt" > "createdAt"'),
        ],
      }),
      this.addColumn({
        schema: 'public',
        table: 'User',
        column: col('emailVerifiedAt', 'timestamptz', {
          codecRef: { codecId: 'pg/timestamptz-string@1' },
        }),
      }),
      this.addUnique({
        schema: 'public',
        table: 'EmailVerificationToken',
        constraint: 'EmailVerificationToken_tokenHash_key',
        columns: ['tokenHash'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'EmailVerificationToken',
        foreignKey: {
          name: 'EmailVerificationToken_userId_fkey',
          columns: ['userId'],
          references: { schema: 'public', table: 'User', columns: ['userId'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
