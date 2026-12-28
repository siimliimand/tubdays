CREATE TABLE `booking_conflict` (
	`booking_id` text PRIMARY KEY NOT NULL,
	`detected_at` text NOT NULL,
	`emailed_at` text,
	`dismissed_at` text,
	FOREIGN KEY (`booking_id`) REFERENCES `booking`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `calendar_export` (
	`id` text PRIMARY KEY NOT NULL,
	`company_id` text NOT NULL,
	`unit_id` text,
	`token_hash` text NOT NULL,
	`created_at` text NOT NULL,
	`last_fetched_at` text,
	FOREIGN KEY (`company_id`) REFERENCES `company`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`unit_id`) REFERENCES `unit`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `calendar_export_token_unique` ON `calendar_export` (`token_hash`);--> statement-breakpoint
CREATE INDEX `calendar_export_company_idx` ON `calendar_export` (`company_id`);