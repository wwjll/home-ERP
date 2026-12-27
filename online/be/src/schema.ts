import { sql } from 'drizzle-orm';
import { check, index, integer, primaryKey, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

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

// RCV-02: one receipt can contain several product rows. The legacy product and
// quantity columns on receipts remain as a summary for existing exports.
export const receiptItems = sqliteTable('receipt_items', {
  id: text().primaryKey(),
  receiptId: text('receipt_id').notNull().references(() => receipts.id, { onDelete: 'cascade' }),
  productId: text('product_id').notNull().references(() => products.id),
  quantity: integer().notNull(),
}, (table) => [
  uniqueIndex('receipt_items_receipt_product').on(table.receiptId, table.productId),
  check('receipt_item_quantity', sql`${table.quantity} > 0`),
]);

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
export type PackedBox = Box & { id: string; stockLineIds: string[] };
export type ShipmentBatch = {
  id: string; date?: string; createdAt?: number; inboundNumber?: string;
  boxes: (Box & { id: string; status: 'processing' | 'completed' | 'returned' })[];
};
export type ShippingPlan = {
  destination: string; items: OrderLine[]; boxes: PackedBox[]; batches: ShipmentBatch[];
};
export const records = sqliteTable('records', {
  id: text().primaryKey(),
  kind: text({ enum: ['outboundOrder'] }).notNull(),
  warehouseId: text('warehouse_id').notNull().references(() => warehouses.id),
  ownerId: text('owner_id').notNull().references(() => users.id),
  title: text().notNull(),
  notes: text().notNull(),
  state: text().notNull(),
  reason: text(),
  details: text({ mode: 'json' }).$type<ShippingPlan>().notNull(),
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
  notes: text().notNull().default(''),
  createdAt: integer('created_at').notNull(),
  shipDate: integer('ship_date'),
  settlementSheetId: text('settlement_sheet_id').references(() => settlementSheets.id),
  supplementId: text('supplement_id').references(() => settlementSupplements.id),
}, (table) => [
  index('stock_lines_warehouse_product').on(table.warehouseId, table.productId, table.status),
  index('stock_lines_record').on(table.recordId),
  check('stock_line_quantity', sql`${table.quantity} > 0`),
]);

// INV-11: read-only copies maintained by the stock_lines triggers in 0025.
const offStockColumns = () => ({
  stockLineId: text('stock_line_id').primaryKey().references(() => stockLines.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
  warehouseId: text('warehouse_id').notNull(),
  productId: text('product_id').notNull(),
  quantity: integer().notNull(),
  receiptId: text('receipt_id'),
  recordId: text('record_id'),
  settled: integer({ mode: 'boolean' }).notNull(),
  notes: text().notNull(),
  createdAt: integer('created_at').notNull(),
  shipDate: integer('ship_date'),
});
export const stockDisposed = sqliteTable('stock_disposed', offStockColumns());
export const stockShipped = sqliteTable('stock_shipped', offStockColumns());

// FIN-03: draft quantities become stock marks only on completion.
export const settlementSheets = sqliteTable('settlement_sheets', {
  id: text().primaryKey(),
  warehouseId: text('warehouse_id').notNull().references(() => warehouses.id),
  notes: text().notNull().default(''),
  createdBy: text('created_by').notNull().references(() => users.id),
  createdAt: integer('created_at').notNull(),
  revision: integer().notNull().default(1),
  pricingMode: text('pricing_mode', { enum: ['historical', 'unit', 'total'] }).notNull().default('historical'),
  amountCents: integer('amount_cents'),
  completedBy: text('completed_by').references(() => users.id),
  completedAt: integer('completed_at'),
  editRequestedBy: text('edit_requested_by').references(() => users.id),
  editRequestedAt: integer('edit_requested_at'),
  reversedBy: text('reversed_by').references(() => users.id),
  reversedAt: integer('reversed_at'),
}, table => [index('settlement_sheets_warehouse').on(table.warehouseId, table.createdAt)]);

export const settlementItems = sqliteTable('settlement_items', {
  sheetId: text('sheet_id').notNull().references(() => settlementSheets.id),
  unitCents: integer('unit_cents'),
  // Both null for sheets that recorded only a product total.
  availableQuantity: integer('available_quantity'),
  shippedQuantity: integer('shipped_quantity'),
  productId: text('product_id').notNull().references(() => products.id),
  quantity: integer().notNull(),
}, table => [
  primaryKey({ columns: [table.sheetId, table.productId] }),
  check('settlement_quantity', sql`${table.quantity} > 0`),
]);

// Links point from stock to the sheet that owns the current mark or the
// supplement that accounts for a disposed fragment. Source IDs are historical.
export const settlementSupplements = sqliteTable('settlement_supplements', {
  id: text().primaryKey(),
  warehouseId: text('warehouse_id').notNull().references(() => warehouses.id),
  productId: text('product_id').notNull().references(() => products.id),
  sheetId: text('sheet_id').references(() => settlementSheets.id),
  sourceLineId: text('source_line_id').notNull(),
  quantity: integer().notNull(),
  remaining: integer().notNull(),
  notes: text().notNull(),
  createdBy: text('created_by').notNull().references(() => users.id),
  createdAt: integer('created_at').notNull(),
}, table => [
  index('supplement_scope').on(table.warehouseId, table.productId, table.createdAt),
  check('supplement_quantity', sql`${table.quantity} > 0 AND ${table.remaining} BETWEEN 0 AND ${table.quantity}`),
]);

export const supplementMovements = sqliteTable('supplement_movements', {
  id: text().primaryKey(),
  supplementId: text('supplement_id').notNull().references(() => settlementSupplements.id),
  stockLineId: text('stock_line_id'),
  kind: text({ enum: ['offset', 'restoreSettled', 'restoreUnsettled', 'cancel'] }).notNull(),
  quantity: integer().notNull(),
  createdAt: integer('created_at').notNull(),
  createdBy: text('created_by').notNull().references(() => users.id),
}, table => [
  index('movement_supplement').on(table.supplementId),
  check('movement_quantity', sql`${table.quantity} > 0`),
]);

export const partnerAccounts = sqliteTable('partner_accounts', {
  partnerId: text('partner_id').primaryKey().references(() => users.id),
  currency: text({ enum: ['CAD', 'USD', 'CNY'] }).notNull(),
  createdAt: integer('created_at').notNull(),
  createdBy: text('created_by').notNull().references(() => users.id),
});

export const payments = sqliteTable('payments', {
  id: text().primaryKey(),
  partnerId: text('partner_id').notNull().references(() => partnerAccounts.partnerId),
  amountCents: integer('amount_cents').notNull(),
  paymentDate: text('payment_date').notNull(),
  notes: text().notNull(),
  createdAt: integer('created_at').notNull(),
  createdBy: text('created_by').notNull().references(() => users.id),
  companyBy: text('company_by').references(() => users.id),
  companyAt: integer('company_at'),
  partnerAt: integer('partner_at'),
  storageKey: text('storage_key'),
  proofName: text('proof_name'),
  contentType: text('content_type'),
  proofSize: integer('proof_size'),
}, table => [
  index('payment_partner').on(table.partnerId, table.createdAt),
  check('payment_positive', sql`${table.amountCents} > 0`),
]);

export type CashDetails = {
  notes: string;
  openingCents?: number;
  priorSettledCents?: number;
  linkedProducts?: { id: string; code: string; category: string; categoryZh: string }[];
  warehouse?: string;
  items?: { code: string; quantity: number; unitCents: number | null;
    availableQuantity?: number | null; shippedQuantity?: number | null }[];
};
export const cashEntries = sqliteTable('cash_entries', {
  sequence: integer().primaryKey({ autoIncrement: true }),
  source: text().notNull().unique(),
  partnerId: text('partner_id').notNull().references(() => partnerAccounts.partnerId),
  paymentId: text('payment_id').unique().references(() => payments.id),
  sheetId: text('sheet_id').references(() => settlementSheets.id),
  kind: text({ enum: ['opening', 'payment', 'settlement', 'reversal'] }).notNull(),
  deltaCents: integer('delta_cents').notNull(),
  details: text({ mode: 'json' }).$type<CashDetails>().notNull(),
  createdAt: integer('created_at').notNull(),
  createdBy: text('created_by').notNull().references(() => users.id),
}, table => [index('cash_partner').on(table.partnerId, table.sequence)]);

export const orderFields = sqliteTable('order_fields', {
  id: text().primaryKey(),
  name: text().notNull(),
  nameZh: text('name_zh').notNull().default(''),
  normalizedName: text('normalized_name').notNull(),
  scope: text().notNull(),
  warehouseId: text('warehouse_id').references(() => warehouses.id),
  visibility: text({ enum: ['admin', 'view'] }).notNull(),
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
  entity: text({ enum: ['outboundOrder'] }).notNull(),
  rec: text().notNull().references(() => records.id),
  category: text({ enum: ['label'] }).notNull(),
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
