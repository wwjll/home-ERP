ALTER TABLE `order_fields` ADD `name_zh` text DEFAULT '' NOT NULL;--> statement-breakpoint
UPDATE `order_fields` SET `name_zh` = `name` WHERE `name_zh` = '';
