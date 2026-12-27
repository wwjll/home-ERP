import { Hono } from 'hono';
import type { ApiEnv } from './auth.ts';
import type { Database, Write } from './database.ts';
import { createAuditRoutes } from './operations/audit.ts';
import { createPeopleRoutes } from './operations/people.ts';
import { createProductRoutes } from './operations/products.ts';
import { createRecordRoutes } from './operations/records.ts';
import { createShippingPlanRoutes } from './operations/shipping-plans.ts';
import { createSettlementRoutes } from './operations/settlements.ts';
import { createStockRoutes } from './operations/stock.ts';
import { createWarehouseRoutes } from './operations/warehouses.ts';

export function createOperations(db: Database, write: Write) {
  const app = new Hono<ApiEnv>();
  app.route('/', createPeopleRoutes(db, write));
  app.route('/', createWarehouseRoutes(db, write));
  app.route('/', createProductRoutes(db, write));
  app.route('/', createStockRoutes(db, write));
  app.route('/settlements', createSettlementRoutes(db, write));
  app.route('/', createRecordRoutes(db));
  app.route('/shipping-plans', createShippingPlanRoutes(db, write));
  app.route('/', createAuditRoutes(db, write));
  return app;
}
