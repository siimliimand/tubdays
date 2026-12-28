CREATE TABLE `block` (
	`id` text PRIMARY KEY NOT NULL,
	`unit_id` text NOT NULL,
	`block_start_ms` integer NOT NULL,
	`block_end_ms` integer NOT NULL,
	`note` text,
	FOREIGN KEY (`unit_id`) REFERENCES `unit`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "block_order_check" CHECK("block_end_ms" > "block_start_ms")
);
--> statement-breakpoint
CREATE INDEX `block_unit_start_idx` ON `block` (`unit_id`,`block_start_ms`);--> statement-breakpoint
CREATE INDEX `block_end_idx` ON `block` (`block_end_ms`);--> statement-breakpoint
CREATE TABLE `booking_settings` (
	`company_id` text PRIMARY KEY NOT NULL,
	`allowed` integer DEFAULT false NOT NULL,
	`enabled` integer DEFAULT false NOT NULL,
	`delivery_from` text,
	`delivery_to` text,
	`pickup_by` text,
	`rental_terms` text,
	`cancellation_policy` text,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`company_id`) REFERENCES `company`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `product_buffer` (
	`product_id` text PRIMARY KEY NOT NULL,
	`before_hours` integer DEFAULT 0 NOT NULL,
	`after_hours` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`product_id`) REFERENCES `product`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "product_buffer_hours_check" CHECK("before_hours" between 0 and 72 and "after_hours" between 0 and 72)
);
--> statement-breakpoint
CREATE TABLE `unit` (
	`id` text PRIMARY KEY NOT NULL,
	`product_id` text NOT NULL,
	`name` text NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`active` integer DEFAULT true NOT NULL,
	FOREIGN KEY (`product_id`) REFERENCES `product`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `unit_product_idx` ON `unit` (`product_id`);--> statement-breakpoint
ALTER TABLE `calendar_feed` ADD `unit_id` text REFERENCES unit(id) ON DELETE set null;