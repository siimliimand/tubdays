CREATE TABLE `job_run` (
	`name` text NOT NULL,
	`day` text NOT NULL,
	`runs` integer NOT NULL,
	`failures` integer NOT NULL,
	`last_error` text,
	`last_run_at` text NOT NULL,
	PRIMARY KEY(`name`, `day`)
);
