CREATE TABLE `invite_codes` (
	`id` text PRIMARY KEY NOT NULL,
	`code` text NOT NULL,
	`email` text,
	`note` text,
	`status` text DEFAULT 'active' NOT NULL,
	`redeemed_by_tenant_id` text,
	`redeemed_by_user_id` text,
	`redeemed_at` text,
	`expires_at` text,
	`created_by_email` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`redeemed_by_tenant_id`) REFERENCES `tenants`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `invite_codes_code_key` ON `invite_codes` (`code`);--> statement-breakpoint
CREATE INDEX `invite_codes_status_idx` ON `invite_codes` (`status`);--> statement-breakpoint
CREATE INDEX `invite_codes_created_at_idx` ON `invite_codes` (`created_at`);