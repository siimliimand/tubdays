CREATE TABLE `account_user` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `account_user_email_unique` ON `account_user` (`email`);--> statement-breakpoint
CREATE TABLE `claim_request` (
	`id` text PRIMARY KEY NOT NULL,
	`company_id` text NOT NULL,
	`kind` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`email` text,
	`name` text,
	`phone` text,
	`message` text,
	`user_id` text,
	`code_hash` text,
	`browser_hash` text,
	`attempts` integer DEFAULT 0 NOT NULL,
	`expires_at` text,
	`terms_version` text,
	`created_at` text NOT NULL,
	`decided_at` text,
	FOREIGN KEY (`company_id`) REFERENCES `company`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `account_user`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "claim_request_kind_check" CHECK("kind" in ('code', 'manual', 'removal')),
	CONSTRAINT "claim_request_status_check" CHECK("status" in ('pending', 'approved', 'rejected'))
);
--> statement-breakpoint
CREATE INDEX `claim_request_company_created_idx` ON `claim_request` (`company_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `claim_request_status_idx` ON `claim_request` (`status`,`kind`);--> statement-breakpoint
CREATE TABLE `company_audit` (
	`id` text PRIMARY KEY NOT NULL,
	`company_id` text NOT NULL,
	`user_id` text,
	`action` text NOT NULL,
	`previous` text,
	`created_at` text NOT NULL,
	FOREIGN KEY (`company_id`) REFERENCES `company`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `account_user`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `company_audit_company_idx` ON `company_audit` (`company_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `company_user` (
	`company_id` text NOT NULL,
	`user_id` text NOT NULL,
	`terms_version` text,
	`terms_accepted_at` text,
	`created_at` text NOT NULL,
	PRIMARY KEY(`company_id`, `user_id`),
	FOREIGN KEY (`company_id`) REFERENCES `company`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `account_user`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "company_user_terms_check" CHECK(("terms_version" is null) = ("terms_accepted_at" is null))
);
--> statement-breakpoint
CREATE INDEX `company_user_user_idx` ON `company_user` (`user_id`);--> statement-breakpoint
CREATE TABLE `login_token` (
	`token_hash` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`expires_at` text NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `account_user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `login_token_user_idx` ON `login_token` (`user_id`);--> statement-breakpoint
CREATE TABLE `session` (
	`id_hash` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`expires_at` text NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `account_user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `session_user_idx` ON `session` (`user_id`);