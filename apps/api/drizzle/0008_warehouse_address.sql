ALTER TABLE `warehouses` ADD `commercial` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `warehouses` ADD `street1` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `warehouses` ADD `street2` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `warehouses` ADD `city` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `warehouses` ADD `region` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `warehouses` ADD `postal_code` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `warehouses` ADD `country` text DEFAULT '' NOT NULL;--> statement-breakpoint
UPDATE `warehouses` SET `city` = trim(substr(`location`, 1, instr(`location`, ',') - 1)) WHERE instr(`location`, ',') > 0;--> statement-breakpoint
UPDATE `warehouses` SET `region` = upper(trim(substr(substr(`location`, instr(`location`, ',') + 1), 1, instr(substr(`location`, instr(`location`, ',') + 1), ',') - 1)))
  WHERE instr(substr(`location`, instr(`location`, ',') + 1), ',') > 0;--> statement-breakpoint
UPDATE `warehouses` SET `country` = CASE WHEN `location` LIKE '%Canada' THEN 'CA' WHEN `location` LIKE '%USA' OR `location` LIKE '%United States' THEN 'US' ELSE '' END;
