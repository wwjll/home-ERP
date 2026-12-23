CREATE TABLE `stock_lines` (
	`id` text PRIMARY KEY NOT NULL,
	`warehouse_id` text NOT NULL,
	`product_id` text NOT NULL,
	`receipt_id` text,
	`record_id` text,
	`quantity` integer NOT NULL,
	`status` text NOT NULL,
	`settled` integer DEFAULT false NOT NULL,
	`multiple_returns` integer DEFAULT false NOT NULL,
	`notes` text DEFAULT '' NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`receipt_id`) REFERENCES `receipts`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`record_id`) REFERENCES `records`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "stock_line_quantity" CHECK("stock_lines"."quantity" > 0)
);
--> statement-breakpoint
CREATE INDEX `stock_lines_warehouse_product` ON `stock_lines` (`warehouse_id`,`product_id`,`status`);--> statement-breakpoint
CREATE INDEX `stock_lines_record` ON `stock_lines` (`record_id`);--> statement-breakpoint
INSERT INTO `stock_lines` (`id`, `warehouse_id`, `product_id`, `quantity`, `status`, `created_at`)
SELECT lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' || substr(hex(randomblob(2)), 2) || '-' || substr('89ab', 1 + (abs(random()) % 4), 1) || substr(hex(randomblob(2)), 2) || '-' || hex(randomblob(6))),
  `warehouse_id`, `product_id`, `pending`, 'pending', CAST(strftime('%s', 'now') AS INTEGER) * 1000
FROM `stocks` WHERE `pending` > 0;--> statement-breakpoint
INSERT INTO `stock_lines` (`id`, `warehouse_id`, `product_id`, `quantity`, `status`, `created_at`)
SELECT lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' || substr(hex(randomblob(2)), 2) || '-' || substr('89ab', 1 + (abs(random()) % 4), 1) || substr(hex(randomblob(2)), 2) || '-' || hex(randomblob(6))),
  `warehouse_id`, `product_id`, `on_hand` - `pending` - `allocated`, 'available', CAST(strftime('%s', 'now') AS INTEGER) * 1000
FROM `stocks` WHERE `on_hand` - `pending` - `allocated` > 0;--> statement-breakpoint
INSERT INTO `stock_lines` (`id`, `warehouse_id`, `product_id`, `record_id`, `quantity`, `status`, `created_at`)
SELECT lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' || substr(hex(randomblob(2)), 2) || '-' || substr('89ab', 1 + (abs(random()) % 4), 1) || substr(hex(randomblob(2)), 2) || '-' || hex(randomblob(6))),
  r.`warehouse_id`, json_extract(item.value, '$.productId'), r.`id`, json_extract(item.value, '$.quantity'),
  CASE r.`state` WHEN 'submitted' THEN 'boxed' ELSE 'shipped' END, r.`updated_at`
FROM `records` r, json_each(r.`details`, '$.items') item
WHERE r.`kind` = 'outboundOrder' AND r.`state` IN ('submitted', 'completed') AND json_extract(item.value, '$.quantity') > 0;--> statement-breakpoint
DROP TABLE `stocks`;--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_products` (
	`id` text PRIMARY KEY NOT NULL,
	`code` text NOT NULL,
	`category` text DEFAULT '' NOT NULL
);
--> statement-breakpoint
INSERT INTO `__new_products`("id", "code", "category") SELECT "id", "sku", "category" FROM `products`;--> statement-breakpoint
DROP TABLE `products`;--> statement-breakpoint
ALTER TABLE `__new_products` RENAME TO `products`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `products_code_unique` ON `products` (`code`);--> statement-breakpoint
ALTER TABLE `stock_processing` ADD `stock_line_id` text;
