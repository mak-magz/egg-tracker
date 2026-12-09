CREATE TABLE `adjustment_submissions` (
	`id` text PRIMARY KEY NOT NULL,
	`adjustment_id` text NOT NULL,
	`payload_hash` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`adjustment_id`) REFERENCES `inventory_adjustments`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `inventory_adjustments` (
	`id` text PRIMARY KEY NOT NULL,
	`adjusted_on` text NOT NULL,
	`size_id` text NOT NULL,
	`delta_eggs` integer NOT NULL,
	`reason` text NOT NULL,
	`notes` text,
	`voided_at` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`size_id`) REFERENCES `sizes`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT `inventory_adjustments_delta_chk` CHECK (`delta_eggs` != 0 AND (`reason` = 'recount' OR `delta_eggs` < 0)),
	CONSTRAINT `inventory_adjustments_reason_chk` CHECK (`reason` IN ('damaged', 'spoiled', 'personal_use', 'other', 'recount'))
);
--> statement-breakpoint
CREATE INDEX `inventory_adjustments_date_idx` ON `inventory_adjustments` (`adjusted_on`,`created_at`);--> statement-breakpoint
CREATE INDEX `inventory_adjustments_size_idx` ON `inventory_adjustments` (`size_id`);--> statement-breakpoint
CREATE INDEX `inventory_adjustments_voided_idx` ON `inventory_adjustments` (`voided_at`);