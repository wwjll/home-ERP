CREATE TABLE `receipt_items` (
	`id` text PRIMARY KEY NOT NULL,
	`receipt_id` text NOT NULL,
	`product_id` text NOT NULL,
	`quantity` integer NOT NULL,
	FOREIGN KEY (`receipt_id`) REFERENCES `receipts`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "receipt_item_quantity" CHECK("receipt_items"."quantity" > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `receipt_items_receipt_product` ON `receipt_items` (`receipt_id`,`product_id`);