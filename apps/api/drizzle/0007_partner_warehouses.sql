DROP INDEX `warehouses_partner_id_unique`;--> statement-breakpoint
CREATE INDEX `warehouses_partner` ON `warehouses` (`partner_id`);