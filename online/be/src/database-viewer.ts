import { getTableColumns, getTableName } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import type { ApiEnv } from './auth.ts';
import type { Database } from './database.ts';
import { fail } from './errors.ts';
import { requireCapability } from './permissions.ts';
import { audit, cashEntries, partnerAccounts, payments, files, orderFields, orderFieldValues, processing, products, receipts, records, sessions, settlementItems, settlementSheets, settlementSupplements, supplementMovements,
  settings, stockDisposed, stockLines, stockShipped, users, warehouses } from './schema.ts';

const hiddenColumns = new Set([users.passwordHash.name, sessions.tokenHash.name, files.storageKey.name]);
const tables = new Map<string, string[]>();
for (const table of [audit, cashEntries, partnerAccounts, payments, files, orderFields, orderFieldValues, products, receipts, records, sessions, settlementItems, settlementSheets, settlementSupplements, supplementMovements,
  settings, stockLines, stockDisposed, stockShipped, processing, users, warehouses]) {
  tables.set(getTableName(table), Object.values(getTableColumns(table)).map(column => column.name).filter(name => !hiddenColumns.has(name)));
}
const pageSize = 50;
const pageNumber = z.coerce.number().int().positive().default(1);

export function createDatabaseViewer(db: Database) {
  const app = new Hono<ApiEnv>();
  app.get('/database', async context => {
    requireCapability(context.get('actor'), 'database.read');
    const name = context.req.query('table') ?? getTableName(stockLines);
    const columns = tables.get(name);
    if (!columns) fail(404, 'Table not found');
    const requestedPage = pageNumber.parse(context.req.query('page'));
    // Identifiers come from the application schema. Both reads use the same SQLite snapshot.
    const projection = columns.map(column => `"${column}"`).join(', ');
    const tx = await db.$client.transaction('read');
    try {
      const count = await tx.execute(`SELECT COUNT(*) AS total FROM "${name}"`);
      const total = Number(count.rows[0].total);
      const page = Math.min(requestedPage, Math.max(1, Math.ceil(total / pageSize)));
      const rows = await tx.execute({
        sql: `SELECT ${projection} FROM "${name}" ORDER BY rowid LIMIT ? OFFSET ?`,
        args: [pageSize, (page - 1) * pageSize],
      });
      return context.json({ tables: [...tables.keys()], table: name, columns, total, page, pageSize, rows: rows.rows });
    } finally {
      tx.close();
    }
  });
  return app;
}
