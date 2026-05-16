CREATE TABLE `sandbox_messages` (
	`id` text PRIMARY KEY NOT NULL,
	`provider_type` text NOT NULL,
	`recipient` text NOT NULL,
	`body` text NOT NULL,
	`sender_id` text,
	`raw_request` text,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `sandbox_settings` (
	`provider_type` text PRIMARY KEY NOT NULL,
	`failure_rate` real DEFAULT 0 NOT NULL,
	`error_code` text,
	`latency` integer DEFAULT 0 NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL
);
