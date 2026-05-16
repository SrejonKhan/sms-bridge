ALTER TABLE `messages` ADD `provider_name` text;--> statement-breakpoint
ALTER TABLE `messages` ADD `routing_strategy` text;--> statement-breakpoint
ALTER TABLE `messages` ADD `latency` integer;--> statement-breakpoint
ALTER TABLE `messages` ADD `queued_at` integer;--> statement-breakpoint
ALTER TABLE `messages` ADD `dequeued_at` integer;--> statement-breakpoint
ALTER TABLE `messages` ADD `processed_at` integer;