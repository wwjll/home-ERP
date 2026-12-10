PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_stock_processing` (
	`id` text PRIMARY KEY NOT NULL,
	`warehouse_id` text NOT NULL,
	`product_id` text NOT NULL,
	`stock_line_id` text,
	`quantity` integer NOT NULL,
	`disposed` integer DEFAULT 0 NOT NULL,
	`steps` text NOT NULL,
	`notes` text NOT NULL,
	`created_by` text NOT NULL,
	`created_at` integer NOT NULL,
	`imported` integer DEFAULT false NOT NULL,
	FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "processing_quantity" CHECK("__new_stock_processing"."quantity" >= 0 AND "__new_stock_processing"."disposed" >= 0 AND "__new_stock_processing"."quantity" + "__new_stock_processing"."disposed" > 0)
);
--> statement-breakpoint
INSERT INTO `__new_stock_processing`("id", "warehouse_id", "product_id", "stock_line_id", "quantity", "disposed", "steps", "notes", "created_by", "created_at", "imported") SELECT "id", "warehouse_id", "product_id", "stock_line_id", "quantity", 0, "steps", "notes", "created_by", "created_at", 0 FROM `stock_processing`;--> statement-breakpoint
DROP TABLE `stock_processing`;--> statement-breakpoint
ALTER TABLE `__new_stock_processing` RENAME TO `stock_processing`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
ALTER TABLE `products` ADD `created_at` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `products` ADD `imported` integer DEFAULT false NOT NULL;--> statement-breakpoint
UPDATE `products` SET `created_at` = coalesce((SELECT min(`time`) FROM `audit` WHERE `entity` = 'product' AND `record_id` = `products`.`id`), 0);--> statement-breakpoint
ALTER TABLE `receipts` ADD `imported` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `records` ADD `imported` integer DEFAULT false NOT NULL;
