import { env } from "cloudflare:workers";

export type StoredProject = {
  id: string;
  name: string;
  color: string;
};

export type StoredPaperReference = {
  title: string;
  semanticScholarId: string;
  arxivId: string;
  doi: string;
};

export type StoredPaper = {
  id: string;
  shortTitle: string;
  title: string;
  authors: string;
  year: number;
  month: number;
  venue: string;
  venueConference?: string;
  venueYear?: number;
  venueRecognition?: string;
  abstract: string;
  arxiv: string;
  pdf: string;
  citations: number;
  x: number;
  y: number;
  accent: string;
  projectId: string;
  read?: boolean;
  custom?: boolean;
  semanticScholarId?: string;
  arxivId?: string;
  doi?: string;
  references?: StoredPaperReference[];
  citationLookupStatus?: "loaded" | "unavailable";
};

export type LibraryState = {
  initialized: boolean;
  projects: StoredProject[];
  papers: StoredPaper[];
  notes: Record<string, string>;
  detailPanelWidth: number;
};

type PaperRow = {
  id: string;
  short_title: string;
  title: string;
  authors: string;
  year: number;
  month: number;
  venue: string;
  venue_conference: string | null;
  venue_year: number | null;
  venue_recognition: string | null;
  abstract: string;
  arxiv: string;
  pdf: string;
  citations: number;
  x: number;
  y: number;
  accent: string;
  project_id: string;
  read: number;
  custom: number;
  semantic_scholar_id: string | null;
  arxiv_id: string | null;
  doi: string | null;
  references_json: string;
  citation_lookup_status: string | null;
};

function getDatabase() {
  if (!env.DB) throw new Error("D1 binding 'DB' is not configured.");
  return env.DB;
}

export async function ensureLibrarySchema() {
  const db = getDatabase();
  await db.batch([
    db.prepare("CREATE TABLE IF NOT EXISTS app_meta (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL)"),
    db.prepare("CREATE TABLE IF NOT EXISTS projects (id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL, color TEXT NOT NULL, sort_order INTEGER NOT NULL DEFAULT 0)"),
    db.prepare("CREATE TABLE IF NOT EXISTS papers (id TEXT PRIMARY KEY NOT NULL, short_title TEXT NOT NULL, title TEXT NOT NULL, authors TEXT NOT NULL, year INTEGER NOT NULL, month INTEGER NOT NULL, venue TEXT NOT NULL, venue_conference TEXT, venue_year INTEGER, venue_recognition TEXT, abstract TEXT NOT NULL, arxiv TEXT NOT NULL, pdf TEXT NOT NULL, citations INTEGER NOT NULL DEFAULT 0, x INTEGER NOT NULL DEFAULT 0, y INTEGER NOT NULL DEFAULT 0, accent TEXT NOT NULL, project_id TEXT NOT NULL, read INTEGER NOT NULL DEFAULT 0, custom INTEGER NOT NULL DEFAULT 0, semantic_scholar_id TEXT, arxiv_id TEXT, doi TEXT, references_json TEXT NOT NULL DEFAULT '[]', citation_lookup_status TEXT, sort_order INTEGER NOT NULL DEFAULT 0)"),
    db.prepare("CREATE TABLE IF NOT EXISTS notes (paper_id TEXT PRIMARY KEY NOT NULL, content TEXT NOT NULL DEFAULT '', updated_at TEXT NOT NULL)"),
    db.prepare("CREATE TABLE IF NOT EXISTS citation_trackers (project_id TEXT PRIMARY KEY NOT NULL, tracked_paper_ids_json TEXT NOT NULL DEFAULT '[]', candidates_json TEXT NOT NULL DEFAULT '[]', last_checked_at TEXT, last_viewed_at TEXT, last_error TEXT)"),
  ]);
  const paperColumns = await db.prepare("PRAGMA table_info(papers)").all<{ name: string }>();
  const existingColumns = new Set(paperColumns.results.map((column) => column.name));
  const missingColumnMigrations = [
    { name: "read", sql: "ALTER TABLE papers ADD COLUMN read INTEGER NOT NULL DEFAULT 0" },
    { name: "venue_conference", sql: "ALTER TABLE papers ADD COLUMN venue_conference TEXT" },
    { name: "venue_year", sql: "ALTER TABLE papers ADD COLUMN venue_year INTEGER" },
    { name: "venue_recognition", sql: "ALTER TABLE papers ADD COLUMN venue_recognition TEXT" },
  ];
  for (const migration of missingColumnMigrations) {
    if (!existingColumns.has(migration.name)) {
      await db.prepare(migration.sql).run();
    }
  }
}

export async function readLibrary(): Promise<LibraryState> {
  await ensureLibrarySchema();
  const db = getDatabase();
  const [meta, panelWidthMeta, projectRows, paperRows, noteRows] = await Promise.all([
    db.prepare("SELECT value FROM app_meta WHERE key = ?").bind("initialized").first<{ value: string }>(),
    db.prepare("SELECT value FROM app_meta WHERE key = ?").bind("detail_panel_width").first<{ value: string }>(),
    db.prepare("SELECT id, name, color FROM projects ORDER BY sort_order, rowid").all<StoredProject>(),
    db.prepare("SELECT * FROM papers ORDER BY sort_order, rowid").all<PaperRow>(),
    db.prepare("SELECT paper_id, content FROM notes").all<{ paper_id: string; content: string }>(),
  ]);

  return {
    initialized: meta?.value === "1",
    projects: projectRows.results,
    papers: paperRows.results.map((row) => ({
      id: row.id,
      shortTitle: row.short_title,
      title: row.title,
      authors: row.authors,
      year: row.year,
      month: row.month,
      venue: row.venue,
      venueConference: row.venue_conference ?? undefined,
      venueYear: row.venue_year ?? undefined,
      venueRecognition: row.venue_recognition ?? undefined,
      abstract: row.abstract,
      arxiv: row.arxiv,
      pdf: row.pdf,
      citations: row.citations,
      x: row.x,
      y: row.y,
      accent: row.accent,
      projectId: row.project_id,
      read: Boolean(row.read),
      custom: Boolean(row.custom),
      semanticScholarId: row.semantic_scholar_id ?? undefined,
      arxivId: row.arxiv_id ?? undefined,
      doi: row.doi ?? undefined,
      references: parseReferences(row.references_json),
      citationLookupStatus: row.citation_lookup_status === "loaded" || row.citation_lookup_status === "unavailable"
        ? row.citation_lookup_status
        : undefined,
    })),
    notes: Object.fromEntries(noteRows.results.map((row) => [row.paper_id, row.content])),
    detailPanelWidth: normalizeDetailPanelWidth(panelWidthMeta?.value),
  };
}

export async function initializeLibrary(projects: StoredProject[], papers: StoredPaper[], notes: Record<string, string>) {
  await ensureLibrarySchema();
  const existing = await getDatabase().prepare("SELECT value FROM app_meta WHERE key = ?").bind("initialized").first<{ value: string }>();
  if (existing?.value === "1") return readLibrary();
  await replaceLibrary(projects, papers, false);
  const db = getDatabase();
  const noteStatements = Object.entries(notes)
    .filter(([paperId, content]) => papers.some((paper) => paper.id === paperId) && typeof content === "string")
    .map(([paperId, content]) => db.prepare("INSERT INTO notes (paper_id, content, updated_at) VALUES (?, ?, ?) ON CONFLICT(paper_id) DO UPDATE SET content = excluded.content, updated_at = excluded.updated_at").bind(paperId, content, new Date().toISOString()));
  await db.batch([
    ...noteStatements,
    db.prepare("INSERT INTO app_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").bind("initialized", "1"),
  ]);
  return readLibrary();
}

export async function replaceLibrary(projects: StoredProject[], papers: StoredPaper[], markInitialized = true) {
  await ensureLibrarySchema();
  const db = getDatabase();
  const statements = [
    db.prepare("DELETE FROM papers"),
    db.prepare("DELETE FROM projects"),
    ...projects.map((project, index) => db.prepare("INSERT INTO projects (id, name, color, sort_order) VALUES (?, ?, ?, ?)")
      .bind(project.id, project.name, project.color, index)),
    ...papers.map((paper, index) => db.prepare("INSERT INTO papers (id, short_title, title, authors, year, month, venue, venue_conference, venue_year, venue_recognition, abstract, arxiv, pdf, citations, x, y, accent, project_id, read, custom, semantic_scholar_id, arxiv_id, doi, references_json, citation_lookup_status, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(
        paper.id,
        paper.shortTitle,
        paper.title,
        paper.authors,
        paper.year,
        paper.month,
        paper.venue,
        paper.venueConference ?? null,
        paper.venueYear ?? null,
        paper.venueRecognition ?? null,
        paper.abstract,
        paper.arxiv,
        paper.pdf,
        paper.citations,
        paper.x,
        paper.y,
        paper.accent,
        paper.projectId,
        paper.read ? 1 : 0,
        paper.custom ? 1 : 0,
        paper.semanticScholarId ?? null,
        paper.arxivId ?? null,
        paper.doi ?? null,
        JSON.stringify(paper.references ?? []),
        paper.citationLookupStatus ?? null,
        index,
      )),
    db.prepare("DELETE FROM notes WHERE paper_id NOT IN (SELECT id FROM papers)"),
    db.prepare("DELETE FROM citation_trackers WHERE project_id NOT IN (SELECT id FROM projects)"),
  ];
  if (markInitialized) {
    statements.push(db.prepare("INSERT INTO app_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").bind("initialized", "1"));
  }
  await db.batch(statements);
}

export async function saveNote(paperId: string, content: string) {
  await ensureLibrarySchema();
  const db = getDatabase();
  if (!content) {
    await db.prepare("DELETE FROM notes WHERE paper_id = ?").bind(paperId).run();
    return;
  }
  await db.prepare("INSERT INTO notes (paper_id, content, updated_at) VALUES (?, ?, ?) ON CONFLICT(paper_id) DO UPDATE SET content = excluded.content, updated_at = excluded.updated_at")
    .bind(paperId, content, new Date().toISOString())
    .run();
}

export async function saveDetailPanelWidth(width: number) {
  await ensureLibrarySchema();
  const normalizedWidth = normalizeDetailPanelWidth(width);
  await getDatabase().prepare("INSERT INTO app_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value")
    .bind("detail_panel_width", String(normalizedWidth))
    .run();
}

function normalizeDetailPanelWidth(value: string | number | undefined) {
  const width = Number(value);
  return Number.isFinite(width) ? Math.min(620, Math.max(320, Math.round(width))) : 390;
}

function parseReferences(value: string): StoredPaperReference[] {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
