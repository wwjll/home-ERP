ALTER TABLE `users` ADD `default_warehouse_id` text REFERENCES warehouses(id) ON DELETE set null;
