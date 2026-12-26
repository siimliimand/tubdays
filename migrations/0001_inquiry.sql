CREATE TABLE `inquiry` (
	`id` text PRIMARY KEY NOT NULL,
	`company_id` text NOT NULL,
	`date_from` text NOT NULL,
	`date_to` text NOT NULL,
	`place` text NOT NULL,
	`product_type` text,
	`people` integer,
	`message` text,
	`name` text NOT NULL,
	`email` text NOT NULL,
	`phone` text,
	`status` text DEFAULT 'pending' NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`company_id`) REFERENCES `company`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "inquiry_status_check" CHECK("status" in ('pending', 'sent', 'failed', 'suppressed')),
	CONSTRAINT "inquiry_product_type_check" CHECK("product_type" in ('wood_tub', 'electric_tub', 'jacuzzi', 'sauna', 'combo', 'other')),
	CONSTRAINT "inquiry_dates_check" CHECK("date_to" >= "date_from")
);
--> statement-breakpoint
CREATE INDEX `inquiry_created_idx` ON `inquiry` (`created_at`);--> statement-breakpoint
CREATE INDEX `inquiry_company_idx` ON `inquiry` (`company_id`);