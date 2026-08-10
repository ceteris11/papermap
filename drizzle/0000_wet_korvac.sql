CREATE TABLE `app_meta` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `notes` (
	`paper_id` text PRIMARY KEY NOT NULL,
	`content` text DEFAULT '' NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `papers` (
	`id` text PRIMARY KEY NOT NULL,
	`short_title` text NOT NULL,
	`title` text NOT NULL,
	`authors` text NOT NULL,
	`year` integer NOT NULL,
	`month` integer NOT NULL,
	`venue` text NOT NULL,
	`abstract` text NOT NULL,
	`arxiv` text NOT NULL,
	`pdf` text NOT NULL,
	`citations` integer DEFAULT 0 NOT NULL,
	`x` integer DEFAULT 0 NOT NULL,
	`y` integer DEFAULT 0 NOT NULL,
	`accent` text NOT NULL,
	`project_id` text NOT NULL,
	`custom` integer DEFAULT false NOT NULL,
	`semantic_scholar_id` text,
	`arxiv_id` text,
	`doi` text,
	`references_json` text DEFAULT '[]' NOT NULL,
	`citation_lookup_status` text,
	`sort_order` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `projects` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`color` text NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL
);
