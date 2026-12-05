#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/83f1876d9af75fcfa226b355ab0ec92611ddb2e58b52ab63a80269dd704f860b/contract';
import endContract from '../../snapshots/83f1876d9af75fcfa226b355ab0ec92611ddb2e58b52ab63a80269dd704f860b/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/d55f76b5f9da3301a10691ec67cc3289d3e6e7dbac282e5fcd7896bd9570df8c/contract';
import startContract from '../../snapshots/d55f76b5f9da3301a10691ec67cc3289d3e6e7dbac282e5fcd7896bd9570df8c/contract.json' with { type: 'json' };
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
