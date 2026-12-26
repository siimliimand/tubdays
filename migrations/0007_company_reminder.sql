CREATE TABLE `company_reminder` (
	`company_id` text NOT NULL,
	`kind` text NOT NULL,
	`key` text NOT NULL,
	`sent_at` text NOT NULL,
	PRIMARY KEY(`company_id`, `kind`, `key`),
	FOREIGN KEY (`company_id`) REFERENCES `company`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "company_reminder_kind_check" CHECK("kind" in ('price_warning', 'price_hidden', 'calendar'))
);
