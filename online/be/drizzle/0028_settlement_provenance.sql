CREATE TABLE `settlement_supplements` (
	`id` text PRIMARY KEY NOT NULL,
	`warehouse_id` text NOT NULL,
	`product_id` text NOT NULL,
	`sheet_id` text,
	`source_line_id` text NOT NULL,
	`quantity` integer NOT NULL,
	`remaining` integer NOT NULL,
	`notes` text NOT NULL,
	`created_by` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`sheet_id`) REFERENCES `settlement_sheets`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "supplement_quantity" CHECK("settlement_supplements"."quantity" > 0 AND "settlement_supplements"."remaining" BETWEEN 0 AND "settlement_supplements"."quantity")
);
--> statement-breakpoint
CREATE INDEX `supplement_scope` ON `settlement_supplements` (`warehouse_id`,`product_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `supplement_movements` (
	`id` text PRIMARY KEY NOT NULL,
	`supplement_id` text NOT NULL,
	`stock_line_id` text,
	`kind` text NOT NULL,
	`quantity` integer NOT NULL,
	`created_at` integer NOT NULL,
	`created_by` text NOT NULL,
	FOREIGN KEY (`supplement_id`) REFERENCES `settlement_supplements`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "movement_quantity" CHECK("supplement_movements"."quantity" > 0)
);
--> statement-breakpoint
CREATE INDEX `movement_supplement` ON `supplement_movements` (`supplement_id`);--> statement-breakpoint
ALTER TABLE `stock_lines` ADD `settlement_sheet_id` text REFERENCES settlement_sheets(id);--> statement-breakpoint
ALTER TABLE `stock_lines` ADD `supplement_id` text REFERENCES settlement_supplements(id);