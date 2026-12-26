CREATE TABLE `stats_email` (
	`company_id` text NOT NULL,
	`user_id` text NOT NULL,
	`month` text NOT NULL,
	`sent_at` text NOT NULL,
	PRIMARY KEY(`company_id`, `user_id`, `month`),
	FOREIGN KEY (`company_id`) REFERENCES `company`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `account_user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
ALTER TABLE `company_user` ADD `stats_email` integer DEFAULT true NOT NULL;