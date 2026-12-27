CREATE TABLE `cash_entries` (
	`sequence` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`source` text NOT NULL,
	`partner_id` text NOT NULL,
	`payment_id` text,
	`sheet_id` text,
	`kind` text NOT NULL,
	`delta_cents` integer NOT NULL,
	`details` text NOT NULL,
	`created_at` integer NOT NULL,
	`created_by` text NOT NULL,
	FOREIGN KEY (`partner_id`) REFERENCES `partner_accounts`(`partner_id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`payment_id`) REFERENCES `payments`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`sheet_id`) REFERENCES `settlement_sheets`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `cash_entries_source_unique` ON `cash_entries` (`source`);--> statement-breakpoint
CREATE UNIQUE INDEX `cash_entries_payment_id_unique` ON `cash_entries` (`payment_id`);--> statement-breakpoint
CREATE INDEX `cash_partner` ON `cash_entries` (`partner_id`,`sequence`);--> statement-breakpoint
CREATE TABLE `partner_accounts` (
	`partner_id` text PRIMARY KEY NOT NULL,
	`currency` text NOT NULL,
	`created_at` integer NOT NULL,
	`created_by` text NOT NULL,
	FOREIGN KEY (`partner_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `payments` (
	`id` text PRIMARY KEY NOT NULL,
	`partner_id` text NOT NULL,
	`amount_cents` integer NOT NULL,
	`payment_date` text NOT NULL,
	`notes` text NOT NULL,
	`created_at` integer NOT NULL,
	`created_by` text NOT NULL,
	`company_by` text,
	`company_at` integer,
	`partner_at` integer,
	`storage_key` text,
	`proof_name` text,
	`content_type` text,
	`proof_size` integer,
	FOREIGN KEY (`partner_id`) REFERENCES `partner_accounts`(`partner_id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`company_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "payment_positive" CHECK("payments"."amount_cents" > 0)
);
--> statement-breakpoint
CREATE INDEX `payment_partner` ON `payments` (`partner_id`,`created_at`);--> statement-breakpoint
ALTER TABLE `settlement_items` ADD `unit_cents` integer;--> statement-breakpoint
ALTER TABLE `settlement_sheets` ADD `pricing_mode` text DEFAULT 'historical' NOT NULL;--> statement-breakpoint
ALTER TABLE `settlement_sheets` ADD `amount_cents` integer;