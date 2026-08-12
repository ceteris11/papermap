CREATE TABLE `citation_trackers` (
	`project_id` text PRIMARY KEY NOT NULL,
	`tracked_paper_ids_json` text DEFAULT '[]' NOT NULL,
	`candidates_json` text DEFAULT '[]' NOT NULL,
	`last_checked_at` text,
	`last_viewed_at` text,
	`last_error` text
);
