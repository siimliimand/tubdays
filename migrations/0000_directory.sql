CREATE TABLE `company` (
	`id` text PRIMARY KEY NOT NULL,
	`slug` text NOT NULL,
	`name` text NOT NULL,
	`legal_name` text,
	`registry_code` text,
	`type` text DEFAULT 'unknown' NOT NULL,
	`description` text,
	`website` text,
	`email` text,
	`phone` text,
	`facebook` text,
	`instagram` text,
	`lat` real NOT NULL,
	`lng` real NOT NULL,
	`address` text,
	`status` text DEFAULT 'unclaimed' NOT NULL,
	`data_source` text DEFAULT 'public' NOT NULL,
	`price_status` text DEFAULT 'none' NOT NULL,
	`last_checked_at` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	CONSTRAINT "company_type_check" CHECK("type" in ('OU', 'FIE', 'AS', 'MTU', 'unknown')),
	CONSTRAINT "company_status_check" CHECK("status" in ('unclaimed', 'claimed', 'hidden', 'removed')),
	CONSTRAINT "company_data_source_check" CHECK("data_source" in ('public', 'company')),
	CONSTRAINT "company_price_status_check" CHECK("price_status" in ('none', 'public_from', 'confirmed', 'bookable')),
	CONSTRAINT "company_registry_code_check" CHECK("registry_code" glob '[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]'),
	CONSTRAINT "company_lat_check" CHECK("lat" between -90 and 90),
	CONSTRAINT "company_lng_check" CHECK("lng" between -180 and 180)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `company_slug_unique` ON `company` (`slug`);--> statement-breakpoint
CREATE INDEX `company_lat_lng_idx` ON `company` (`lat`,`lng`);--> statement-breakpoint
CREATE INDEX `company_status_idx` ON `company` (`status`);--> statement-breakpoint
CREATE TABLE `company_source` (
	`id` text PRIMARY KEY NOT NULL,
	`company_id` text NOT NULL,
	`field` text NOT NULL,
	`source_url` text NOT NULL,
	`collected_at` text NOT NULL,
	FOREIGN KEY (`company_id`) REFERENCES `company`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "company_source_field_check" CHECK("field" in ('contacts', 'location', 'service_area', 'delivery', 'products', 'prices'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `company_source_unique` ON `company_source` (`company_id`,`field`,`source_url`);--> statement-breakpoint
CREATE TABLE `delivery_rule` (
	`id` text PRIMARY KEY NOT NULL,
	`company_id` text NOT NULL,
	`type` text,
	`params` text,
	`max_km` real,
	`self_pickup` integer DEFAULT false NOT NULL,
	FOREIGN KEY (`company_id`) REFERENCES `company`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "delivery_rule_type_check" CHECK("type" in ('free', 'fixed', 'per_km', 'bands')),
	CONSTRAINT "delivery_rule_params_check" CHECK(("type" is null) = ("params" is null) and ("params" is null or json_valid("params")))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `delivery_rule_company_unique` ON `delivery_rule` (`company_id`);--> statement-breakpoint
CREATE TABLE `outreach` (
	`company_id` text PRIMARY KEY NOT NULL,
	`status` text DEFAULT 'not_contacted' NOT NULL,
	`last_contact_at` text,
	`channel` text,
	`notes` text,
	`do_not_contact` integer DEFAULT false NOT NULL,
	FOREIGN KEY (`company_id`) REFERENCES `company`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "outreach_status_check" CHECK("status" in ('not_contacted', 'emailed', 'called', 'claimed', 'declined', 'removed'))
);
--> statement-breakpoint
CREATE TABLE `place` (
	`id` text PRIMARY KEY NOT NULL,
	`slug` text NOT NULL,
	`name` text NOT NULL,
	`type` text NOT NULL,
	`county_code` text NOT NULL,
	`lat` real NOT NULL,
	`lng` real NOT NULL,
	`geojson` text,
	`content_md` text,
	CONSTRAINT "place_type_check" CHECK("type" in ('county', 'town', 'area'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `place_slug_unique` ON `place` (`slug`);--> statement-breakpoint
CREATE INDEX `place_type_idx` ON `place` (`type`);--> statement-breakpoint
CREATE TABLE `product` (
	`id` text PRIMARY KEY NOT NULL,
	`company_id` text NOT NULL,
	`type` text NOT NULL,
	`name` text NOT NULL,
	`capacity_persons` integer,
	`active` integer DEFAULT true NOT NULL,
	FOREIGN KEY (`company_id`) REFERENCES `company`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "product_type_check" CHECK("type" in ('wood_tub', 'electric_tub', 'jacuzzi', 'sauna', 'combo', 'other'))
);
--> statement-breakpoint
CREATE INDEX `product_company_idx` ON `product` (`company_id`);--> statement-breakpoint
CREATE TABLE `public_price` (
	`id` text PRIMARY KEY NOT NULL,
	`company_id` text NOT NULL,
	`product_id` text,
	`amount` integer NOT NULL,
	`source_url` text NOT NULL,
	`checked_at` text NOT NULL,
	`note` text,
	FOREIGN KEY (`company_id`) REFERENCES `company`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`product_id`) REFERENCES `product`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "public_price_amount_check" CHECK("amount" > 0)
);
--> statement-breakpoint
CREATE INDEX `public_price_company_idx` ON `public_price` (`company_id`);--> statement-breakpoint
CREATE TABLE `referral_event` (
	`company_id` text NOT NULL,
	`type` text NOT NULL,
	`page` text NOT NULL,
	`channel` text NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`company_id`) REFERENCES `company`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "referral_event_type_check" CHECK("type" in ('view', 'website_click', 'phone_reveal', 'email_click', 'inquiry', 'booking_request')),
	CONSTRAINT "referral_event_channel_check" CHECK("channel" in ('portal', 'widget', 'link', 'manual', 'api', 'ai'))
);
--> statement-breakpoint
CREATE INDEX `referral_event_company_created_idx` ON `referral_event` (`company_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `service_area` (
	`id` text PRIMARY KEY NOT NULL,
	`company_id` text NOT NULL,
	`type` text NOT NULL,
	`radius_km` real,
	`county_codes` text,
	`polygon` text,
	FOREIGN KEY (`company_id`) REFERENCES `company`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "service_area_type_check" CHECK("type" in ('radius', 'county', 'polygon')),
	CONSTRAINT "service_area_value_check" CHECK(("type" = 'radius' and "radius_km" is not null and "radius_km" > 0)
        or ("type" = 'county' and "county_codes" is not null and json_valid("county_codes"))
        or ("type" = 'polygon' and "polygon" is not null and json_valid("polygon")))
);
--> statement-breakpoint
CREATE INDEX `service_area_company_idx` ON `service_area` (`company_id`);