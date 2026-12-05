#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/4fe9b8548d073314a03ce7fbd18e2a9fd788764e5b5c0f2baf864764b6d1bfd6/contract';
import startContract from '../../snapshots/4fe9b8548d073314a03ce7fbd18e2a9fd788764e5b5c0f2baf864764b6d1bfd6/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/98e2bd4135ed588c7993f7dd2dd3e0ec71d315ee312269c4d2f333518c6345c3/contract';
import endContract from '../../snapshots/98e2bd4135ed588c7993f7dd2dd3e0ec71d315ee312269c4d2f333518c6345c3/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  checkExpression,
  col,
  primaryKey,
} from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'PricingProfile',
        columns: [
          col('datasetVersion', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('label', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('profileId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('profileIndex', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [
          primaryKey(['profileId']),
          checkExpression(
            'profile_index_range_08fe743c',
            '"profileIndex" >= 0 AND "profileIndex" < 20',
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'SimulatedOffer',
        columns: [
          col('available', 'bool', { notNull: true, codecRef: { codecId: 'pg/bool@1' } }),
          col('couponCents', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('couponCode', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('productId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('profileId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('regularCents', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('saleCents', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('validFrom', 'timestamptz', { codecRef: { codecId: 'pg/timestamptz-string@1' } }),
          col('validUntil', 'timestamptz', { codecRef: { codecId: 'pg/timestamptz-string@1' } }),
        ],
        constraints: [
          primaryKey(['profileId', 'productId']),
          checkExpression(
            'simulated_offer_money_bb12863e',
            '"regularCents" >= 0 AND ("saleCents" IS NULL OR ("saleCents" >= 0 AND "saleCents" <= "regularCents")) AND ("couponCents" IS NULL OR ("couponCents" >= 0 AND "couponCents" <= COALESCE("saleCents", "regularCents") AND "couponCode" IS NOT NULL))',
          ),
          checkExpression(
            'simulated_offer_validity_b4c1f6e4',
            '"validFrom" IS NULL OR "validUntil" IS NULL OR "validFrom" < "validUntil"',
          ),
        ],
      }),
      this.addUnique({
        schema: 'public',
        table: 'PricingProfile',
        constraint: 'PricingProfile_datasetVersion_profileIndex_key',
        columns: ['datasetVersion', 'profileIndex'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'SimulatedOffer',
        index: 'SimulatedOffer_productId_idx_5858600a',
        columns: ['productId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'SimulatedOffer',
        index: 'SimulatedOffer_profileId_idx_d9cdfcaf',
        columns: ['profileId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'SimulatedOffer',
        foreignKey: {
          name: 'SimulatedOffer_profileId_fkey',
          columns: ['profileId'],
          references: { schema: 'public', table: 'PricingProfile', columns: ['profileId'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'SimulatedOffer',
        foreignKey: {
          name: 'SimulatedOffer_productId_fkey',
          columns: ['productId'],
          references: { schema: 'public', table: 'Product', columns: ['productId'] },
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
