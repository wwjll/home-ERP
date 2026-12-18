UPDATE `files` SET `state` = 'cleared' WHERE `state` = 'expired';--> statement-breakpoint
DELETE FROM `settings` WHERE `key` IN ('label', 'evidence');--> statement-breakpoint
DROP INDEX `files_due`;--> statement-breakpoint
CREATE INDEX `files_stored` ON `files` (`state`,`uploaded_at`);--> statement-breakpoint
ALTER TABLE `files` DROP COLUMN `expires_at`;
