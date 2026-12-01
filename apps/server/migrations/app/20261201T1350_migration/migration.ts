#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/6aa3c319065a6da0188ea88b4ef6f52491607401b60a4770e875b3790c064b27/contract';
import endContract from '../../snapshots/6aa3c319065a6da0188ea88b4ef6f52491607401b60a4770e875b3790c064b27/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/c171c82dc07a89cb93b93182d8a858326b74124fcf7a718680473650b368b13b/contract';
import startContract from '../../snapshots/c171c82dc07a89cb93b93182d8a858326b74124fcf7a718680473650b368b13b/contract.json' with { type: 'json' };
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
        table: 'Application',
        columns: [
          col('company', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('deadline', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('isArchived', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('jobDescription', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('jobUrl', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('location', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('resume', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('role', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('salaryMax', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('salaryMin', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('salaryUnit', 'text', {
            notNull: true,
            default: lit('YEARLY'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('source', 'text', {
            notNull: true,
            default: lit('MANUAL'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('status', 'text', {
            notNull: true,
            default: lit('WISHLIST'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('userId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('workMode', 'text', {
            notNull: true,
            default: lit('UNKNOWN'),
            codecRef: { codecId: 'pg/text@1' },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'Application_salaryUnit_check_76e1ef96',
            sql`"salaryUnit" IN ('YEARLY', 'MONTHLY')`,
          ),
          checkExpression(
            'Application_source_check_08d6229a',
            sql`"source" IN ('MANUAL', 'EMAIL')`,
          ),
          checkExpression(
            'Application_status_check_a3d1b5ec',
            sql`"status" IN ('WISHLIST', 'APPLIED', 'OA', 'INTERVIEW', 'OFFER', 'REJECTED', 'GHOSTED')`,
          ),
          checkExpression(
            'Application_workMode_check_d42f44aa',
            sql`"workMode" IN ('REMOTE', 'ONSITE', 'HYBRID', 'UNKNOWN')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'ApplicationEvent',
        columns: [
          col('applicationId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('fromStatus', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('toStatus', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('type', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'ApplicationEvent_fromStatus_check_aa394bdc',
            sql`"fromStatus" IN ('WISHLIST', 'APPLIED', 'OA', 'INTERVIEW', 'OFFER', 'REJECTED', 'GHOSTED')`,
          ),
          checkExpression(
            'ApplicationEvent_toStatus_check_3b300c9d',
            sql`"toStatus" IN ('WISHLIST', 'APPLIED', 'OA', 'INTERVIEW', 'OFFER', 'REJECTED', 'GHOSTED')`,
          ),
          checkExpression(
            'ApplicationEvent_type_check_8ddf69e9',
            sql`"type" IN ('CREATED', 'STATUS_CHANGED')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'ApplicationNote',
        columns: [
          col('applicationId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('text', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Application',
        index: 'Application_userId_idx_a489d58a',
        columns: ['userId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Application',
        index: 'Application_userId_status_idx_e4a128ba',
        columns: ['userId', 'status'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ApplicationEvent',
        index: 'ApplicationEvent_applicationId_createdAt_idx_9384a092',
        columns: ['applicationId', 'createdAt'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ApplicationEvent',
        index: 'ApplicationEvent_applicationId_idx_8158f91a',
        columns: ['applicationId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ApplicationNote',
        index: 'ApplicationNote_applicationId_idx_8158f91a',
        columns: ['applicationId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Application',
        foreignKey: {
          name: 'Application_userId_fkey',
          columns: ['userId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ApplicationEvent',
        foreignKey: {
          name: 'ApplicationEvent_applicationId_fkey',
          columns: ['applicationId'],
          references: { schema: 'public', table: 'Application', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ApplicationNote',
        foreignKey: {
          name: 'ApplicationNote_applicationId_fkey',
          columns: ['applicationId'],
          references: { schema: 'public', table: 'Application', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
