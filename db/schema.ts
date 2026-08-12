import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const appMeta = sqliteTable("app_meta", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

export const projects = sqliteTable("projects", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  color: text("color").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const papers = sqliteTable("papers", {
  id: text("id").primaryKey(),
  shortTitle: text("short_title").notNull(),
  title: text("title").notNull(),
  authors: text("authors").notNull(),
  year: integer("year").notNull(),
  month: integer("month").notNull(),
  venue: text("venue").notNull(),
  venueConference: text("venue_conference"),
  venueYear: integer("venue_year"),
  venueRecognition: text("venue_recognition"),
  abstract: text("abstract").notNull(),
  arxiv: text("arxiv").notNull(),
  pdf: text("pdf").notNull(),
  citations: integer("citations").notNull().default(0),
  x: integer("x").notNull().default(0),
  y: integer("y").notNull().default(0),
  accent: text("accent").notNull(),
  projectId: text("project_id").notNull(),
  read: integer("read", { mode: "boolean" }).notNull().default(false),
  custom: integer("custom", { mode: "boolean" }).notNull().default(false),
  semanticScholarId: text("semantic_scholar_id"),
  arxivId: text("arxiv_id"),
  doi: text("doi"),
  referencesJson: text("references_json").notNull().default("[]"),
  citationLookupStatus: text("citation_lookup_status"),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const notes = sqliteTable("notes", {
  paperId: text("paper_id").primaryKey(),
  content: text("content").notNull().default(""),
  updatedAt: text("updated_at").notNull(),
});

export const citationTrackers = sqliteTable("citation_trackers", {
  projectId: text("project_id").primaryKey(),
  trackedPaperIdsJson: text("tracked_paper_ids_json").notNull().default("[]"),
  candidatesJson: text("candidates_json").notNull().default("[]"),
  lastCheckedAt: text("last_checked_at"),
  lastViewedAt: text("last_viewed_at"),
  lastError: text("last_error"),
});
