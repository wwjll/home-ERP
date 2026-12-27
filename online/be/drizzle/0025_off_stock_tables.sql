CREATE TABLE `stock_disposed` (
	`stock_line_id` text PRIMARY KEY NOT NULL,
	`warehouse_id` text NOT NULL,
	`product_id` text NOT NULL,
	`quantity` integer NOT NULL,
	`receipt_id` text,
	`record_id` text,
	`settled` integer NOT NULL,
	`notes` text NOT NULL,
	`created_at` integer NOT NULL,
	`ship_date` integer,
	FOREIGN KEY (`stock_line_id`) REFERENCES `stock_lines`(`id`) ON UPDATE cascade ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `stock_shipped` (
	`stock_line_id` text PRIMARY KEY NOT NULL,
	`warehouse_id` text NOT NULL,
	`product_id` text NOT NULL,
	`quantity` integer NOT NULL,
	`receipt_id` text,
	`record_id` text,
	`settled` integer NOT NULL,
	`notes` text NOT NULL,
	`created_at` integer NOT NULL,
	`ship_date` integer,
	FOREIGN KEY (`stock_line_id`) REFERENCES `stock_lines`(`id`) ON UPDATE cascade ON DELETE cascade
);
--> statement-breakpoint
-- INV-11: preserve the stock line ID and stored dates, including NULL.
INSERT INTO stock_disposed
SELECT id, warehouse_id, product_id, quantity, receipt_id, record_id, settled, notes, created_at, ship_date
FROM stock_lines WHERE status = 'disposed';
--> statement-breakpoint
INSERT INTO stock_shipped
SELECT id, warehouse_id, product_id, quantity, receipt_id, record_id, settled, notes, created_at, ship_date
FROM stock_lines WHERE status = 'shipped';
--> statement-breakpoint
-- Splitting a line can insert a new fragment already disposed or shipped.
CREATE TRIGGER stock_lines_off_stock_insert
AFTER INSERT ON stock_lines
WHEN NEW.status IN ('disposed', 'shipped')
BEGIN
  INSERT INTO stock_disposed
  SELECT NEW.id, NEW.warehouse_id, NEW.product_id, NEW.quantity, NEW.receipt_id, NEW.record_id,
         NEW.settled, NEW.notes, NEW.created_at, NEW.ship_date WHERE NEW.status = 'disposed';
  INSERT INTO stock_shipped
  SELECT NEW.id, NEW.warehouse_id, NEW.product_id, NEW.quantity, NEW.receipt_id, NEW.record_id,
         NEW.settled, NEW.notes, NEW.created_at, NEW.ship_date WHERE NEW.status = 'shipped';
END;
--> statement-breakpoint
-- Refresh same-status edits too. A restore or return leaves neither entry.
CREATE TRIGGER stock_lines_off_stock_update
AFTER UPDATE ON stock_lines
WHEN OLD.status IN ('disposed', 'shipped') OR NEW.status IN ('disposed', 'shipped')
BEGIN
  DELETE FROM stock_disposed WHERE stock_line_id IN (OLD.id, NEW.id) AND OLD.status = 'disposed';
  DELETE FROM stock_shipped WHERE stock_line_id IN (OLD.id, NEW.id) AND OLD.status = 'shipped';
  INSERT INTO stock_disposed
  SELECT NEW.id, NEW.warehouse_id, NEW.product_id, NEW.quantity, NEW.receipt_id, NEW.record_id,
         NEW.settled, NEW.notes, NEW.created_at, NEW.ship_date WHERE NEW.status = 'disposed';
  INSERT INTO stock_shipped
  SELECT NEW.id, NEW.warehouse_id, NEW.product_id, NEW.quantity, NEW.receipt_id, NEW.record_id,
         NEW.settled, NEW.notes, NEW.created_at, NEW.ship_date WHERE NEW.status = 'shipped';
END;
