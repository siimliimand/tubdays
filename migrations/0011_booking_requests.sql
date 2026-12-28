CREATE TABLE `booking` (
	`id` text PRIMARY KEY NOT NULL,
	`company_id` text NOT NULL,
	`product_id` text,
	`unit_id` text,
	`channel` text NOT NULL,
	`status` text DEFAULT 'unverified' NOT NULL,
	`start_date` text NOT NULL,
	`end_date` text NOT NULL,
	`starts_ms` integer NOT NULL,
	`ends_ms` integer NOT NULL,
	`block_start_ms` integer NOT NULL,
	`block_end_ms` integer NOT NULL,
	`fulfilment` text NOT NULL,
	`address` text,
	`lat` real,
	`lng` real,
	`customer_name` text,
	`customer_email` text,
	`customer_phone` text,
	`notes` text,
	`price_total` integer,
	`price_snapshot` text NOT NULL,
	`terms_snapshot` text NOT NULL,
	`created_at` text NOT NULL,
	`requested_ms` integer,
	`expires_ms` integer,
	`token_hash` text,
	`decided_at` text,
	`cancel_reason` text,
	FOREIGN KEY (`company_id`) REFERENCES `company`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`product_id`) REFERENCES `product`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`unit_id`) REFERENCES `unit`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "booking_channel_check" CHECK("channel" in ('portal', 'widget', 'link', 'manual')),
	CONSTRAINT "booking_status_check" CHECK("status" in ('unverified', 'request', 'confirmed', 'completed', 'declined', 'cancelled_by_customer', 'cancelled_by_company', 'expired')),
	CONSTRAINT "booking_fulfilment_check" CHECK("fulfilment" in ('delivery', 'pickup')),
	CONSTRAINT "booking_order_check" CHECK("block_end_ms" > "block_start_ms")
);
--> statement-breakpoint
CREATE INDEX `booking_company_status_idx` ON `booking` (`company_id`,`status`);--> statement-breakpoint
CREATE INDEX `booking_unit_start_idx` ON `booking` (`unit_id`,`block_start_ms`);--> statement-breakpoint
CREATE INDEX `booking_status_expires_idx` ON `booking` (`status`,`expires_ms`);--> statement-breakpoint
CREATE INDEX `booking_email_idx` ON `booking` (`customer_email`);--> statement-breakpoint
CREATE UNIQUE INDEX `booking_token_unique` ON `booking` (`token_hash`);