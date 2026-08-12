import { env } from "cloudflare:workers";
import { ensureLibrarySchema } from "./library";
import { compareCitationTrackerCandidates } from "../lib/citation-tracker-sort";

export type TrackerRelevance = "high" | "medium" | "low";

export type StoredTrackerCandidate = {
  semanticScholarId: string;
  title: string;
  authors: string;
  year: number | null;
  venue: string;
  arxivId: string;
  doi: string;
  url: string;
  citationCount: number;
  trackedPaperIds: string[];
  relevance: TrackerRelevance | null;
  firstSeenAt: string;
  lastSeenAt: string;
};

export type TrackerCandidateInput = Omit<StoredTrackerCandidate, "trackedPaperIds" | "relevance" | "firstSeenAt" | "lastSeenAt"> & {
  trackedPaperId: string;
};

type TrackerRow = {
  project_id: string;
  tracked_paper_ids_json: string;
  candidates_json: string;
  last_checked_at: string | null;
  last_viewed_at: string | null;
  last_error: string | null;
};

type TrackedPaperRow = {
  id: string;
  title: string;
  short_title: string;
  semantic_scholar_id: string;
};

export type CitationTrackerState = {
  projectId: string;
  trackedPapers: Array<{
    paperId: string;
    title: string;
    shortTitle: string;
    semanticScholarId: string;
  }>;
  candidates: Array<StoredTrackerCandidate & {
    citedTrackedPaperCount: number;
    trackedPaperTitles: string[];
    isNew: boolean;
  }>;
  lastCheckedAt: string | null;
  lastViewedAt: string | null;
  lastError: string | null;
  newCount: number;
};

function getDatabase() {
  if (!env.DB) throw new Error("D1 binding 'DB' is not configured.");
  return env.DB;
}

export async function ensureCitationTrackerSchema() {
  await ensureLibrarySchema();
  const db = getDatabase();
  await db.prepare(`CREATE TABLE IF NOT EXISTS citation_trackers (
    project_id TEXT PRIMARY KEY NOT NULL,
    tracked_paper_ids_json TEXT NOT NULL DEFAULT '[]',
    candidates_json TEXT NOT NULL DEFAULT '[]',
    last_checked_at TEXT,
    last_viewed_at TEXT,
    last_error TEXT
  )`).run();
}

export async function readCitationTracker(projectId: string): Promise<CitationTrackerState> {
  await ensureCitationTrackerSchema();
  const db = getDatabase();
  const project = await db.prepare("SELECT id FROM projects WHERE id = ?").bind(projectId).first<{ id: string }>();
  if (!project) throw new Error("Project not found.");

  const row = await readTrackerRow(projectId);
  const trackedIds = row ? parseStringArray(row.tracked_paper_ids_json) : [];
  const trackedRows = await db.prepare(`SELECT id, title, short_title, semantic_scholar_id
      FROM papers
      WHERE project_id = ? AND semantic_scholar_id IS NOT NULL AND semantic_scholar_id != ''`)
    .bind(projectId)
    .all<TrackedPaperRow>();
  const trackedById = new Map(
    trackedRows.results
      .filter((paper) => trackedIds.includes(paper.id))
      .map((paper) => [paper.id, paper]),
  );
  const validTrackedIds = trackedIds.filter((paperId) => trackedById.has(paperId));
  const registeredSemanticScholarIds = new Set(trackedRows.results.map((paper) => paper.semantic_scholar_id));
  const candidates = (row ? parseCandidates(row.candidates_json) : [])
    .map((candidate) => ({
      ...candidate,
      trackedPaperIds: candidate.trackedPaperIds.filter((paperId) => trackedById.has(paperId)),
    }))
    .filter((candidate) => candidate.trackedPaperIds.length > 0 && !registeredSemanticScholarIds.has(candidate.semanticScholarId));
  const lastViewedAt = row?.last_viewed_at ?? null;
  const enrichedCandidates = candidates
    .map((candidate) => ({
      ...candidate,
      citedTrackedPaperCount: candidate.trackedPaperIds.length,
      trackedPaperTitles: candidate.trackedPaperIds.map((paperId) => trackedById.get(paperId)?.short_title ?? trackedById.get(paperId)?.title ?? paperId),
      isNew: !lastViewedAt || candidate.firstSeenAt > lastViewedAt,
    }))
    .sort(compareCitationTrackerCandidates);

  if (row && (validTrackedIds.length !== trackedIds.length || candidates.length !== parseCandidates(row.candidates_json).length)) {
    await writeTrackerRow({
      projectId,
      trackedPaperIds: validTrackedIds,
      candidates,
      lastCheckedAt: row.last_checked_at,
      lastViewedAt,
      lastError: row.last_error,
    });
  }

  return {
    projectId,
    trackedPapers: validTrackedIds.map((paperId) => {
      const paper = trackedById.get(paperId)!;
      return { paperId, title: paper.title, shortTitle: paper.short_title, semanticScholarId: paper.semantic_scholar_id };
    }),
    candidates: enrichedCandidates,
    lastCheckedAt: row?.last_checked_at ?? null,
    lastViewedAt,
    lastError: row?.last_error ?? null,
    newCount: enrichedCandidates.filter((candidate) => candidate.isNew).length,
  };
}

export async function saveTrackedPapers(projectId: string, requestedPaperIds: string[]) {
  await ensureCitationTrackerSchema();
  const db = getDatabase();
  const paperRows = await db.prepare(`SELECT id
      FROM papers
      WHERE project_id = ? AND semantic_scholar_id IS NOT NULL AND semantic_scholar_id != ''`)
    .bind(projectId)
    .all<{ id: string }>();
  const allowedIds = new Set(paperRows.results.map((paper) => paper.id));
  const trackedPaperIds = [...new Set(requestedPaperIds)].filter((paperId) => allowedIds.has(paperId));
  const existing = await readTrackerRow(projectId);
  const previousTrackedPaperIds = existing ? parseStringArray(existing.tracked_paper_ids_json) : [];
  const selectionChanged = previousTrackedPaperIds.length !== trackedPaperIds.length
    || previousTrackedPaperIds.some((paperId) => !trackedPaperIds.includes(paperId));
  const candidates = (existing ? parseCandidates(existing.candidates_json) : [])
    .map((candidate) => ({
      ...candidate,
      trackedPaperIds: candidate.trackedPaperIds.filter((paperId) => trackedPaperIds.includes(paperId)),
    }))
    .filter((candidate) => candidate.trackedPaperIds.length > 0);

  await writeTrackerRow({
    projectId,
    trackedPaperIds,
    candidates,
    lastCheckedAt: selectionChanged ? null : existing?.last_checked_at ?? null,
    lastViewedAt: existing?.last_viewed_at ?? null,
    lastError: null,
  });
  return readCitationTracker(projectId);
}

export async function mergeCitationTrackerRefresh(
  projectId: string,
  successfulTrackedPaperIds: string[],
  fetchedCandidates: TrackerCandidateInput[],
  checkedAt: string,
  lastError: string | null,
) {
  await ensureCitationTrackerSchema();
  const existing = await readTrackerRow(projectId);
  const trackedPaperIds = existing ? parseStringArray(existing.tracked_paper_ids_json) : [];
  const successfulIds = new Set(successfulTrackedPaperIds);
  const candidates = new Map<string, StoredTrackerCandidate>();

  for (const candidate of existing ? parseCandidates(existing.candidates_json) : []) {
    const remainingTrackedIds = candidate.trackedPaperIds.filter((paperId) => !successfulIds.has(paperId));
    if (remainingTrackedIds.length) candidates.set(candidate.semanticScholarId, { ...candidate, trackedPaperIds: remainingTrackedIds });
  }

  for (const candidate of fetchedCandidates) {
    if (!trackedPaperIds.includes(candidate.trackedPaperId)) continue;
    const previous = candidates.get(candidate.semanticScholarId)
      ?? (existing ? parseCandidates(existing.candidates_json).find((item) => item.semanticScholarId === candidate.semanticScholarId) : undefined);
    const trackedIds = new Set(previous?.trackedPaperIds ?? []);
    trackedIds.add(candidate.trackedPaperId);
    candidates.set(candidate.semanticScholarId, {
      semanticScholarId: candidate.semanticScholarId,
      title: candidate.title || previous?.title || "Untitled paper",
      authors: candidate.authors || previous?.authors || "",
      year: candidate.year ?? previous?.year ?? null,
      venue: candidate.venue || previous?.venue || "",
      arxivId: candidate.arxivId || previous?.arxivId || "",
      doi: candidate.doi || previous?.doi || "",
      url: candidate.url || previous?.url || "",
      citationCount: candidate.citationCount || previous?.citationCount || 0,
      trackedPaperIds: [...trackedIds],
      relevance: previous?.relevance ?? null,
      firstSeenAt: previous?.firstSeenAt ?? checkedAt,
      lastSeenAt: checkedAt,
    });
  }

  await writeTrackerRow({
    projectId,
    trackedPaperIds,
    candidates: [...candidates.values()].filter((candidate) => candidate.trackedPaperIds.length > 0),
    lastCheckedAt: checkedAt,
    lastViewedAt: existing?.last_viewed_at ?? null,
    lastError,
  });
  return readCitationTracker(projectId);
}

export async function updateCandidateRelevance(projectId: string, semanticScholarId: string, relevance: TrackerRelevance) {
  await ensureCitationTrackerSchema();
  const existing = await readTrackerRow(projectId);
  if (!existing) throw new Error("Citation tracker not found.");
  let found = false;
  const candidates = parseCandidates(existing.candidates_json).map((candidate) => {
    if (candidate.semanticScholarId !== semanticScholarId) return candidate;
    found = true;
    return { ...candidate, relevance };
  });
  if (!found) throw new Error("Tracked recommendation not found.");
  await writeTrackerRow({
    projectId,
    trackedPaperIds: parseStringArray(existing.tracked_paper_ids_json),
    candidates,
    lastCheckedAt: existing.last_checked_at,
    lastViewedAt: existing.last_viewed_at,
    lastError: existing.last_error,
  });
  return readCitationTracker(projectId);
}

export async function markCitationTrackerViewed(projectId: string, viewedAt = new Date().toISOString()) {
  await ensureCitationTrackerSchema();
  const existing = await readTrackerRow(projectId);
  if (!existing) return readCitationTracker(projectId);
  await writeTrackerRow({
    projectId,
    trackedPaperIds: parseStringArray(existing.tracked_paper_ids_json),
    candidates: parseCandidates(existing.candidates_json),
    lastCheckedAt: existing.last_checked_at,
    lastViewedAt: viewedAt,
    lastError: existing.last_error,
  });
  return readCitationTracker(projectId);
}

async function readTrackerRow(projectId: string) {
  return getDatabase().prepare("SELECT * FROM citation_trackers WHERE project_id = ?").bind(projectId).first<TrackerRow>();
}

async function writeTrackerRow(input: {
  projectId: string;
  trackedPaperIds: string[];
  candidates: StoredTrackerCandidate[];
  lastCheckedAt: string | null;
  lastViewedAt: string | null;
  lastError: string | null;
}) {
  await getDatabase().prepare(`INSERT INTO citation_trackers
      (project_id, tracked_paper_ids_json, candidates_json, last_checked_at, last_viewed_at, last_error)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(project_id) DO UPDATE SET
        tracked_paper_ids_json = excluded.tracked_paper_ids_json,
        candidates_json = excluded.candidates_json,
        last_checked_at = excluded.last_checked_at,
        last_viewed_at = excluded.last_viewed_at,
        last_error = excluded.last_error`)
    .bind(
      input.projectId,
      JSON.stringify(input.trackedPaperIds),
      JSON.stringify(input.candidates),
      input.lastCheckedAt,
      input.lastViewedAt,
      input.lastError,
    )
    .run();
}

function parseStringArray(value: string) {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

function parseCandidates(value: string): StoredTrackerCandidate[] {
  try {
    const parsed = JSON.parse(value);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((candidate): candidate is StoredTrackerCandidate =>
      Boolean(candidate && typeof candidate.semanticScholarId === "string" && Array.isArray(candidate.trackedPaperIds)),
    );
  } catch {
    return [];
  }
}
