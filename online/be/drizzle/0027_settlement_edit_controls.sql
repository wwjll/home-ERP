ALTER TABLE `settlement_sheets` ADD `revision` integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `settlement_sheets` ADD `completed_by` text REFERENCES users(id);--> statement-breakpoint
ALTER TABLE `settlement_sheets` ADD `completed_at` integer;--> statement-breakpoint
ALTER TABLE `settlement_sheets` ADD `edit_requested_by` text REFERENCES users(id);--> statement-breakpoint
ALTER TABLE `settlement_sheets` ADD `edit_requested_at` integer;