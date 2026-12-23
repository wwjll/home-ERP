CREATE TABLE `order_field_values` (
	`field_id` text NOT NULL,
	`record_id` text NOT NULL,
	`value` text NOT NULL,
	PRIMARY KEY(`field_id`, `record_id`),
	FOREIGN KEY (`field_id`) REFERENCES `order_fields`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`record_id`) REFERENCES `records`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `order_field_values_record` ON `order_field_values` (`record_id`);--> statement-breakpoint
CREATE TABLE `order_fields` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`normalized_name` text NOT NULL,
	`scope` text NOT NULL,
	`warehouse_id` text,
	`visibility` text NOT NULL,
	FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `order_fields_scope_name` ON `order_fields` (`scope`,`normalized_name`);--> statement-breakpoint
CREATE TABLE `stock_processing` (
	`id` text PRIMARY KEY NOT NULL,
	`warehouse_id` text NOT NULL,
	`product_id` text NOT NULL,
	`quantity` integer NOT NULL,
	`steps` text NOT NULL,
	`notes` text NOT NULL,
	`created_by` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "processing_quantity" CHECK("stock_processing"."quantity" > 0)
);
--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_stocks` (
	`warehouse_id` text NOT NULL,
	`product_id` text NOT NULL,
	`on_hand` integer DEFAULT 0 NOT NULL,
	`allocated` integer DEFAULT 0 NOT NULL,
	`pending` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`warehouse_id`, `product_id`),
	FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "stock_quantities" CHECK("__new_stocks"."on_hand" >= "__new_stocks"."pending" + "__new_stocks"."allocated" AND "__new_stocks"."allocated" >= 0 AND "__new_stocks"."pending" >= 0)
);
--> statement-breakpoint
INSERT INTO `__new_stocks`("warehouse_id", "product_id", "on_hand", "allocated") SELECT "warehouse_id", "product_id", "on_hand", "allocated" FROM `stocks`;--> statement-breakpoint
DROP TABLE `stocks`;--> statement-breakpoint
ALTER TABLE `__new_stocks` RENAME TO `stocks`;--> statement-breakpoint
PRAGMA foreign_keys=ON;
