ALTER TABLE `audit` ADD `on_behalf_of` text REFERENCES users(id);--> statement-breakpoint
ALTER TABLE `sessions` ADD `acting_as` text REFERENCES users(id);