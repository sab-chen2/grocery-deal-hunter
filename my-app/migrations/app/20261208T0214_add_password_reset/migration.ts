#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/290eb7c12ac283cb52db859844d2ed9f160c7b2698da4f6e599bf8dd3c9cefa9/contract';
import startContract from '../../snapshots/290eb7c12ac283cb52db859844d2ed9f160c7b2698da4f6e599bf8dd3c9cefa9/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/b85674f4f78135e35826ab4aab3197c9f57be6b256786052b4ddf0a5dd49c2a0/contract';
import endContract from '../../snapshots/b85674f4f78135e35826ab4aab3197c9f57be6b256786052b4ddf0a5dd49c2a0/contract.json' with { type: 'json' };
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
        table: 'PasswordResetToken',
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
          checkExpression('password_reset_expiry_ba6ba4ee', '"expiresAt" > "createdAt"'),
        ],
      }),
      this.addUnique({
        schema: 'public',
        table: 'PasswordResetToken',
        constraint: 'PasswordResetToken_tokenHash_key',
        columns: ['tokenHash'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'PasswordResetToken',
        foreignKey: {
          name: 'PasswordResetToken_userId_fkey',
          columns: ['userId'],
          references: { schema: 'public', table: 'User', columns: ['userId'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
