UPDATE `records` SET `details` = json_remove(`details`, '$.tracking') WHERE `kind` = 'outboundOrder' AND json_type(`details`, '$.tracking') IS NOT NULL;--> statement-breakpoint
UPDATE `order_fields` SET `visibility` = 'view' WHERE `visibility` = 'edit';
