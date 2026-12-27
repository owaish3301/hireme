#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/6ec84e8eb20fb7dfddca2dee1f502cc437428314dc60bbdd6c1aa6597f9c4318/contract';
import endContract from '../../snapshots/6ec84e8eb20fb7dfddca2dee1f502cc437428314dc60bbdd6c1aa6597f9c4318/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/755ccabf1df9af088dd06c1bf0a9c9ac763a338e8179fd678121ce88a896a4dc/contract';
import startContract from '../../snapshots/755ccabf1df9af088dd06c1bf0a9c9ac763a338e8179fd678121ce88a896a4dc/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  checkExpression,
  col,
  lit,
  primaryKey,
  sql,
} from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'Email',
        columns: [
          col('accessToken', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('address', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('googleSub', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('historyId', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('lastSyncedOn', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('refreshToken', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('syncStatus', 'text', {
            notNull: true,
            default: lit('ACTIVE'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('tokenExpiresAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('userId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'Email_syncStatus_check_10fdc89e',
            sql`"syncStatus" IN ('ACTIVE', 'SYNCING', 'ERROR', 'DISCONNECTED')`,
          ),
        ],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Email',
        constraint: 'Email_googleSub_key',
        columns: ['googleSub'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Email',
        constraint: 'Email_userId_address_key',
        columns: ['userId', 'address'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Email',
        index: 'Email_userId_idx_a489d58a',
        columns: ['userId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Email',
        foreignKey: {
          name: 'Email_userId_fkey',
          columns: ['userId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
