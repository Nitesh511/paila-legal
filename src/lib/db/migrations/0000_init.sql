CREATE TABLE `achievements` (
	`code` text PRIMARY KEY NOT NULL,
	`earned_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`deleted` integer DEFAULT false NOT NULL,
	`dirty` integer DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE `activities` (
	`id` text PRIMARY KEY NOT NULL,
	`type` text DEFAULT 'walk' NOT NULL,
	`started_at` integer NOT NULL,
	`ended_at` integer,
	`moving_sec` integer,
	`distance_m` real,
	`steps` integer,
	`kcal` integer,
	`avg_pace_s_km` integer,
	`elev_gain_m` real,
	`polyline` text,
	`bbox` text,
	`title` text,
	`visibility` text DEFAULT 'private' NOT NULL,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`deleted` integer DEFAULT false NOT NULL,
	`dirty` integer DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE INDEX `activities_started_idx` ON `activities` (`started_at`);--> statement-breakpoint
CREATE TABLE `activity_points` (
	`activity_id` text NOT NULL,
	`seq` integer NOT NULL,
	`recorded_at` integer NOT NULL,
	`lat` real NOT NULL,
	`lng` real NOT NULL,
	`alt_m` real,
	`accuracy_m` real,
	`speed_mps` real,
	`cum_steps` integer,
	PRIMARY KEY(`activity_id`, `seq`),
	FOREIGN KEY (`activity_id`) REFERENCES `activities`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `calorie_logs` (
	`id` text PRIMARY KEY NOT NULL,
	`kcal` integer NOT NULL,
	`meal` text,
	`note` text,
	`logged_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`deleted` integer DEFAULT false NOT NULL,
	`dirty` integer DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE INDEX `calorie_logged_idx` ON `calorie_logs` (`logged_at`);--> statement-breakpoint
CREATE TABLE `daily_steps` (
	`day` text PRIMARY KEY NOT NULL,
	`steps` integer NOT NULL,
	`source` text NOT NULL,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`deleted` integer DEFAULT false NOT NULL,
	`dirty` integer DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE `goals` (
	`id` text PRIMARY KEY NOT NULL,
	`start_weight_kg` real NOT NULL,
	`target_weight_kg` real NOT NULL,
	`target_date` text NOT NULL,
	`weekly_rate_kg` real NOT NULL,
	`daily_kcal` integer NOT NULL,
	`daily_water_ml` integer NOT NULL,
	`daily_steps` integer NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`deleted` integer DEFAULT false NOT NULL,
	`dirty` integer DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE INDEX `goals_active_idx` ON `goals` (`is_active`);--> statement-breakpoint
CREATE TABLE `profiles` (
	`id` text PRIMARY KEY NOT NULL,
	`username` text NOT NULL,
	`name_theme` text NOT NULL,
	`avatar_id` text,
	`avatar_uri` text,
	`sex` text,
	`birth_date` text,
	`height_cm` real,
	`activity_level` text,
	`units` text DEFAULT 'metric' NOT NULL,
	`timezone` text,
	`onboarded_at` integer,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`deleted` integer DEFAULT false NOT NULL,
	`dirty` integer DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE `sync_state` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text
);
--> statement-breakpoint
CREATE TABLE `water_logs` (
	`id` text PRIMARY KEY NOT NULL,
	`amount_ml` integer NOT NULL,
	`logged_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`deleted` integer DEFAULT false NOT NULL,
	`dirty` integer DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE INDEX `water_logged_idx` ON `water_logs` (`logged_at`);--> statement-breakpoint
CREATE TABLE `weight_logs` (
	`id` text PRIMARY KEY NOT NULL,
	`weight_kg` real NOT NULL,
	`body_fat_pct` real,
	`logged_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`deleted` integer DEFAULT false NOT NULL,
	`dirty` integer DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE INDEX `weight_logged_idx` ON `weight_logs` (`logged_at`);