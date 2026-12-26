CREATE TABLE `busy_interval` (
	`feed_id` text NOT NULL,
	`start_ms` integer NOT NULL,
	`end_ms` integer NOT NULL,
	FOREIGN KEY (`feed_id`) REFERENCES `calendar_feed`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "busy_interval_order_check" CHECK("end_ms" > "start_ms")
);
--> statement-breakpoint
CREATE INDEX `busy_interval_feed_start_idx` ON `busy_interval` (`feed_id`,`start_ms`);--> statement-breakpoint
CREATE TABLE `calendar_feed` (
	`id` text PRIMARY KEY NOT NULL,
	`company_id` text NOT NULL,
	`url_encrypted` text NOT NULL,
	`url_host` text NOT NULL,
	`label` text NOT NULL,
	`product_type` text,
	`all_day_only` integer DEFAULT false NOT NULL,
	`include_keywords` text DEFAULT '[]' NOT NULL,
	`exclude_keywords` text DEFAULT '[]' NOT NULL,
	`version` integer DEFAULT 0 NOT NULL,
	`etag` text,
	`last_modified` text,
	`last_attempt_at` text,
	`last_success_at` text,
	`error_code` text,
	`has_warnings` integer DEFAULT false NOT NULL,
	`window_from` text,
	`window_until` text,
	`created_at` text NOT NULL,
	FOREIGN KEY (`company_id`) REFERENCES `company`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "calendar_feed_product_type_check" CHECK("product_type" in ('wood_tub', 'electric_tub', 'jacuzzi', 'sauna', 'combo', 'other'))
);
--> statement-breakpoint
CREATE INDEX `calendar_feed_company_idx` ON `calendar_feed` (`company_id`);--> statement-breakpoint
CREATE INDEX `calendar_feed_attempt_idx` ON `calendar_feed` (`last_attempt_at`);