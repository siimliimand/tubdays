CREATE TABLE `extra` (
	`id` text PRIMARY KEY NOT NULL,
	`company_id` text NOT NULL,
	`name` text NOT NULL,
	`price_type` text NOT NULL,
	`price` integer NOT NULL,
	`mandatory` integer DEFAULT false NOT NULL,
	FOREIGN KEY (`company_id`) REFERENCES `company`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "extra_price_type_check" CHECK("price_type" in ('per_booking', 'per_day', 'per_unit')),
	CONSTRAINT "extra_price_check" CHECK("price" > 0)
);
--> statement-breakpoint
CREATE INDEX `extra_company_idx` ON `extra` (`company_id`);--> statement-breakpoint
CREATE TABLE `product_rate` (
	`product_id` text PRIMARY KEY NOT NULL,
	`weekday` integer NOT NULL,
	`weekend` integer,
	`holiday` integer,
	`extra_day` integer,
	`min_days` integer,
	`confirmed_at` text NOT NULL,
	FOREIGN KEY (`product_id`) REFERENCES `product`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "product_rate_price_check" CHECK("weekday" > 0 and coalesce("weekend", 1) > 0
        and coalesce("holiday", 1) > 0 and coalesce("extra_day", 1) > 0),
	CONSTRAINT "product_rate_min_days_check" CHECK("min_days" between 1 and 14)
);
