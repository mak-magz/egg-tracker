CREATE TABLE `invite_requests` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`farm_name` text,
	`status` text DEFAULT 'pending' NOT NULL,
	`invite_code_id` text,
	`reviewed_by_email` text,
	`reviewed_at` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`invite_code_id`) REFERENCES `invite_codes`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `invite_requests_status_idx` ON `invite_requests` (`status`);--> statement-breakpoint
CREATE INDEX `invite_requests_created_at_idx` ON `invite_requests` (`created_at`);--> statement-breakpoint
CREATE INDEX `invite_requests_email_idx` ON `invite_requests` (`email`);--> statement-breakpoint
CREATE UNIQUE INDEX `invite_requests_pending_email_key` ON `invite_requests` (`email`) WHERE "invite_requests"."status" = 'pending';