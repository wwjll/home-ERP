import { sql } from 'drizzle-orm';
import { check, index, integer, primaryKey, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';
import type { AnySQLiteColumn } from 'drizzle-orm/sqlite-core';

export const users = sqliteTable('users', {
  id: text().primaryKey(),
  username: text().notNull().unique(),
  alias: text().notNull(),
  role: text({ enum: ['superAdmin', 'admin', 'partner'] }).notNull(),
  passwordHash: text('password_hash').notNull(),
  active: integer({ mode: 'boolean' }).notNull().default(true),
  failures: integer().notNull().default(0),
  lockedUntil: integer('locked_until'),
  language: text({ enum: ['en', 'zh'] }),
  theme: text({ enum: ['system', 'light', 'dark'] }).notNull().default('system'),
  // INV-09: the warehouse the inventory page opens with.
  defaultWarehouseId: text('default_warehouse_id').references((): AnySQLiteColumn => warehouses.id, { onDelete: 'set null' }),
  // AUTH-11: the verified sign-in email, stored in lower case.
  email: text(),
}, (table) => [uniqueIndex('users_email').on(table.email)]);

// AUTH-11, AUTH-12 (ADR-0011): one pending verification link per user; only the token's hash is kept.
export const emailLinks = sqliteTable('email_links', {
  tokenHash: text('token_hash').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  email: text().notNull(),
  createdAt: integer('created_at').notNull(),
  expiresAt: integer('expires_at').notNull(),
}, (table) => [index('email_links_user').on(table.userId)]);

// AUTH-13, AUTH-14 (ADR-0011): the current sign-in code of a user, hashed.
export const emailCodes = sqliteTable('email_codes', {
  userId: text('user_id').primaryKey().references(() => users.id, { onDelete: 'cascade' }),
  codeHash: text('code_hash').notNull(),
  sentAt: integer('sent_at').notNull(),
  expiresAt: integer('expires_at').notNull(),
  attempts: integer().notNull().default(0),
});

export const sessions = sqliteTable('sessions', {
  tokenHash: text('token_hash').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  createdAt: integer('created_at').notNull(),
  expiresAt: integer('expires_at').notNull(),
  device: text().notNull(),
  actingAs: text('acting_as').references(() => users.id, { onDelete: 'set null' }),
}, (table) => [index('sessions_user').on(table.userId)]);

export const warehouses = sqliteTable('warehouses', {
  id: text().primaryKey(),
  name: text().notNull(),
  location: text().notNull(),
  street1: text().notNull().default(''),
  street2: text().notNull().default(''),
  city: text().notNull().default(''),
  region: text().notNull().default(''),
  postalCode: text('postal_code').notNull().default(''),
  country: text().notNull().default(''),
  partnerId: text('partner_id').notNull().references(() => users.id),
}, (table) => [index('warehouses_partner').on(table.partnerId)]);

export const products = sqliteTable('products', {
  id: text().primaryKey(),
  code: text().notNull().unique(),
  category: text().notNull().default(''),
  categoryZh: text('category_zh').notNull().default(''),
  createdAt: integer('created_at').notNull().default(0),
});

export const receipts = sqliteTable('receipts', {
  id: text().primaryKey(),
  warehouseId: text('warehouse_id').notNull().references(() => warehouses.id),
  productId: text('product_id').notNull().references(() => products.id),
  quantity: integer().notNull(),
  kind: text({ enum: ['return', 'transfer', 'purchase', 'other'] }).notNull(),
  notes: text().notNull(),
  createdBy: text('created_by').notNull().references(() => users.id),
  createdAt: integer('created_at').notNull(),
  imported: integer({ mode: 'boolean' }).notNull().default(false),
}, (table) => [check('receipt_quantity', sql`${table.quantity} > 0`)]);

export const processing = sqliteTable('stock_processing', {
  id: text().primaryKey(),
  warehouseId: text('warehouse_id').notNull().references(() => warehouses.id),
  productId: text('product_id').notNull().references(() => products.id),
  stockLineId: text('stock_line_id'),
  quantity: integer().notNull(),
  disposed: integer().notNull().default(0),
  steps: text({ mode: 'json' }).$type<string[]>().notNull(),
  notes: text().notNull(),
  createdBy: text('created_by').notNull().references(() => users.id),
  createdAt: integer('created_at').notNull(),
  imported: integer({ mode: 'boolean' }).notNull().default(false),
}, (table) => [check('processing_quantity', sql`${table.quantity} >= 0 AND ${table.disposed} >= 0 AND ${table.quantity} + ${table.disposed} > 0`)]);

export type OrderLine = { productId: string; quantity: number };
export type Box = { items: OrderLine[]; sizeCm: string; weightKg?: number; label?: string };
export type RecordKind = 'outboundOrder' | 'task' | 'request';
export type PackedBox = Box & { id: string; stockLineIds: string[] };
export type ShipmentBatch = {
  id: string; name: string; date?: string; createdAt?: number; inboundNumber?: string;
  boxes: (Box & { id: string; status: 'processing' | 'completed' | 'returned' })[];
};
export type ShippingPlan = {
  destination: string; tracking: string; items: OrderLine[]; boxes: PackedBox[]; batches: ShipmentBatch[];
};
export type RecordDetails =
  | ShippingPlan
  | { destination: string; tracking: string; items: OrderLine[]; boxes?: Box[]; inboundNumber?: string }
  | { due?: string; referenceUrl?: string; result?: string; rewardCents: number; currency: string; stockLineIds?: string[] }
  | { category: 'reimbursement' | 'workClaim'; requestedCents: number; currency: string; date: string; approvedCents?: number };

export const records = sqliteTable('records', {
  id: text().primaryKey(),
  kind: text({ enum: ['outboundOrder', 'task', 'request'] }).notNull(),
  warehouseId: text('warehouse_id').notNull().references(() => warehouses.id),
  ownerId: text('owner_id').notNull().references(() => users.id),
  title: text().notNull(),
  notes: text().notNull(),
  state: text().notNull(),
  reason: text(),
  details: text({ mode: 'json' }).$type<RecordDetails>().notNull(),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
  imported: integer({ mode: 'boolean' }).notNull().default(false),
}, (table) => [index('records_warehouse_kind').on(table.warehouseId, table.kind), index('records_owner_kind').on(table.ownerId, table.kind)]);

export const stockStatuses = ['pending', 'available', 'boxed', 'shipped', 'disposed'] as const;
export const stockLines = sqliteTable('stock_lines', {
  id: text().primaryKey(),
  warehouseId: text('warehouse_id').notNull().references(() => warehouses.id),
  productId: text('product_id').notNull().references(() => products.id),
  receiptId: text('receipt_id').references(() => receipts.id),
  recordId: text('record_id').references(() => records.id),
  quantity: integer().notNull(),
  status: text({ enum: stockStatuses }).notNull(),
  settled: integer({ mode: 'boolean' }).notNull().default(false),
  multipleReturns: integer('multiple_returns', { mode: 'boolean' }).notNull().default(false),
  notes: text().notNull().default(''),
  createdAt: integer('created_at').notNull(),
}, (table) => [
  index('stock_lines_warehouse_product').on(table.warehouseId, table.productId, table.status),
  index('stock_lines_record').on(table.recordId),
  check('stock_line_quantity', sql`${table.quantity} > 0`),
]);

export const settlements = sqliteTable('settlements', {
  id: text().primaryKey(),
  recordId: text('record_id').notNull().unique().references(() => records.id),
  warehouseId: text('warehouse_id').notNull().references(() => warehouses.id),
  amountCents: integer('amount_cents').notNull(),
  currency: text().notNull(),
  createdAt: integer('created_at').notNull(),
}, (table) => [check('settlement_amount', sql`${table.amountCents} > 0`)]);

export const orderFields = sqliteTable('order_fields', {
  id: text().primaryKey(),
  name: text().notNull(),
  nameZh: text('name_zh').notNull().default(''),
  normalizedName: text('normalized_name').notNull(),
  scope: text().notNull(),
  warehouseId: text('warehouse_id').references(() => warehouses.id),
  visibility: text({ enum: ['admin', 'view', 'edit'] }).notNull(),
}, (table) => [uniqueIndex('order_fields_scope_name').on(table.scope, table.normalizedName)]);

export const orderFieldValues = sqliteTable('order_field_values', {
  fieldId: text('field_id').notNull().references(() => orderFields.id),
  recordId: text('record_id').notNull().references(() => records.id),
  value: text().notNull(),
}, (table) => [
  primaryKey({ columns: [table.fieldId, table.recordId] }),
  index('order_field_values_record').on(table.recordId),
]);

export const files = sqliteTable('files', {
  id: text().primaryKey(),
  entity: text({ enum: ['outboundOrder', 'task', 'request'] }).notNull(),
  rec: text().notNull().references(() => records.id),
  category: text({ enum: ['label', 'evidence'] }).notNull(),
  name: text().notNull(),
  contentType: text('content_type').notNull(),
  size: integer().notNull(),
  storageKey: text('storage_key').notNull(),
  uploadedBy: text('uploaded_by').notNull().references(() => users.id),
  uploadedAt: integer('uploaded_at').notNull(),
  // FILE-02, FILE-07: `cleared` means removed by the storage cap.
  state: text({ enum: ['stored', 'cleared', 'deleted'] }).notNull(),
  deletedBy: text('deleted_by').references(() => users.id),
  deletedAt: integer('deleted_at'),
}, (table) => [
  index('files_record').on(table.rec, table.state),
  index('files_stored').on(table.state, table.uploadedAt),
  check('file_size', sql`${table.size} > 0 AND ${table.size} <= 10485760`),
]);

// FILE-02, BKP-02, BKP-04: `fileCapMb`, `backupCapMb` (0 = no limit) and `backupEvery` (0 on change, 1 daily, 7 weekly).
export const settings = sqliteTable('settings', {
  key: text().primaryKey(),
  value: integer().notNull(),
});

export const audit = sqliteTable('audit', {
  id: text().primaryKey(),
  actor: text().references(() => users.id),
  onBehalfOf: text('on_behalf_of').references(() => users.id),
  channel: text({ enum: ['web', 'system'] }).notNull(),
  entity: text().notNull(),
  recordId: text('record_id').notNull(),
  action: text().notNull(),
  payload: text({ mode: 'json' }).$type<Record<string, unknown>>().notNull(),
  time: integer().notNull(),
}, (table) => [index('audit_record').on(table.entity, table.recordId, table.time)]);
