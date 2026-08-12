import { NextRequest, NextResponse } from "next/server";
import {
  markCitationTrackerViewed,
  mergeCitationTrackerRefresh,
  readCitationTracker,
  saveTrackedPapers,
  updateCandidateRelevance,
  type TrackerCandidateInput,
  type TrackerRelevance,
} from "@/db/citation-tracker";
import { semanticScholarFetch, semanticScholarHeaders } from "@/lib/semantic-scholar";

const TRACKER_REFRESH_INTERVAL_MS = 24 * 60 * 60 * 1_000;
const CITATIONS_PER_PAGE = 1_000;
const MAX_CITATIONS_PER_TRACKED_PAPER = 5_000;

type SemanticScholarPaper = {
  paperId?: string;
  title?: string;
  authors?: Array<{ name?: string }>;
  year?: number;
  venue?: string | null;
  citationCount?: number;
  externalIds?: { ArXiv?: string; DOI?: string } | null;
  url?: string;
};

type CitationPage = {
  data?: Array<{ citingPaper?: SemanticScholarPaper | null } | null>;
  next?: number | null;
};

export async function GET(request: NextRequest) {
  try {
    const projectId = requiredProjectId(request.nextUrl.searchParams.get("projectId"));
    return NextResponse.json(await readCitationTracker(projectId));
  } catch (error) {
    return trackerError(error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json() as { projectId?: string; paperIds?: string[] };
    const projectId = requiredProjectId(body.projectId);
    if (!Array.isArray(body.paperIds) || body.paperIds.some((paperId) => typeof paperId !== "string")) {
      return NextResponse.json({ error: "paperIds must be an array of paper IDs." }, { status: 400 });
    }
    return NextResponse.json(await saveTrackedPapers(projectId, body.paperIds));
  } catch (error) {
    return trackerError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json() as { projectId?: string; action?: string };
    const projectId = requiredProjectId(body.projectId);
    if (body.action !== "refresh") {
      return NextResponse.json({ error: "Unsupported tracker action." }, { status: 400 });
    }

    const current = await readCitationTracker(projectId);
    const lastCheckedAt = current.lastCheckedAt ? new Date(current.lastCheckedAt).getTime() : 0;
    const nextCheckAt = lastCheckedAt ? new Date(lastCheckedAt + TRACKER_REFRESH_INTERVAL_MS).toISOString() : null;
    if (lastCheckedAt && Date.now() - lastCheckedAt < TRACKER_REFRESH_INTERVAL_MS) {
      return NextResponse.json({ ...current, refreshed: false, nextCheckAt });
    }
    if (!current.trackedPapers.length) {
      return NextResponse.json({ ...current, refreshed: false, nextCheckAt: null });
    }

    const checkedAt = new Date().toISOString();
    const fetchedCandidates: TrackerCandidateInput[] = [];
    const successfulTrackedPaperIds: string[] = [];
    const errors: string[] = [];

    // Claim this project's daily check before making external requests so repeated
    // Citation Map mounts cannot start duplicate Semantic Scholar syncs.
    await mergeCitationTrackerRefresh(projectId, [], [], checkedAt, null);

    for (const trackedPaper of current.trackedPapers) {
      try {
        const candidates = await fetchCitingPapers(trackedPaper.semanticScholarId, trackedPaper.paperId);
        fetchedCandidates.push(...candidates);
        successfulTrackedPaperIds.push(trackedPaper.paperId);
      } catch (error) {
        errors.push(`${trackedPaper.shortTitle}: ${error instanceof Error ? error.message : "Citation lookup failed."}`);
      }
    }

    const state = await mergeCitationTrackerRefresh(
      projectId,
      successfulTrackedPaperIds,
      fetchedCandidates,
      checkedAt,
      errors.length ? errors.join(" ") : null,
    );
    return NextResponse.json({
      ...state,
      refreshed: true,
      nextCheckAt: new Date(new Date(checkedAt).getTime() + TRACKER_REFRESH_INTERVAL_MS).toISOString(),
    });
  } catch (error) {
    return trackerError(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json() as {
      projectId?: string;
      action?: "relevance" | "viewed";
      semanticScholarId?: string;
      relevance?: TrackerRelevance;
    };
    const projectId = requiredProjectId(body.projectId);
    if (body.action === "viewed") {
      return NextResponse.json(await markCitationTrackerViewed(projectId));
    }
    if (body.action === "relevance") {
      if (!body.semanticScholarId || !isRelevance(body.relevance)) {
        return NextResponse.json({ error: "A paper ID and high, medium, or low relevance are required." }, { status: 400 });
      }
      return NextResponse.json(await updateCandidateRelevance(projectId, body.semanticScholarId, body.relevance));
    }
    return NextResponse.json({ error: "Unsupported tracker action." }, { status: 400 });
  } catch (error) {
    return trackerError(error);
  }
}

async function fetchCitingPapers(semanticScholarId: string, trackedPaperId: string): Promise<TrackerCandidateInput[]> {
  const fields = ["paperId", "title", "authors", "year", "venue", "citationCount", "externalIds", "url"].join(",");
  const citingPapers = new Map<string, SemanticScholarPaper>();
  let offset = 0;

  while (offset < MAX_CITATIONS_PER_TRACKED_PAPER) {
    const response = await semanticScholarFetch(
      `https://api.semanticscholar.org/graph/v1/paper/${encodeURIComponent(semanticScholarId)}/citations?fields=${encodeURIComponent(fields)}&limit=${CITATIONS_PER_PAGE}&offset=${offset}`,
      { headers: semanticScholarHeaders(), cache: "no-store", signal: AbortSignal.timeout(25_000) },
    );
    if (!response.ok) {
      const message = response.status === 429
        ? "Semantic Scholar rate limit reached."
        : response.status === 404
          ? "Paper not found on Semantic Scholar."
          : "Could not load citing papers.";
      throw new Error(message);
    }
    const page = await response.json() as CitationPage;
    for (const citation of page.data ?? []) {
      const paper = citation?.citingPaper;
      if (paper?.paperId) citingPapers.set(paper.paperId, paper);
    }
    if (typeof page.next !== "number" || page.next <= offset || page.next >= MAX_CITATIONS_PER_TRACKED_PAPER) break;
    offset = page.next;
  }

  return [...citingPapers.values()]
    .filter((paper) => paper.paperId !== semanticScholarId)
    .map((paper) => ({
      semanticScholarId: paper.paperId!,
      title: paper.title?.trim() || "Untitled paper",
      authors: (paper.authors ?? []).map((author) => author.name?.trim()).filter(Boolean).join(", "),
      year: Number.isInteger(paper.year) ? paper.year! : null,
      venue: paper.venue?.trim() ?? "",
      arxivId: paper.externalIds?.ArXiv?.replace(/v\d+$/i, "") ?? "",
      doi: paper.externalIds?.DOI?.toLowerCase() ?? "",
      url: paper.url ?? `https://www.semanticscholar.org/paper/${paper.paperId}`,
      citationCount: paper.citationCount ?? 0,
      trackedPaperId,
    }));
}

function requiredProjectId(value?: string | null) {
  const projectId = value?.trim();
  if (!projectId) throw new Error("projectId is required.");
  return projectId;
}

function isRelevance(value: unknown): value is TrackerRelevance {
  return value === "high" || value === "medium" || value === "low";
}

function trackerError(error: unknown) {
  console.error("Papermap citation tracker error", error);
  const message = error instanceof Error ? error.message : "Citation tracker operation failed.";
  const status = /required|not found|must be/i.test(message) ? 400 : 500;
  return NextResponse.json({ error: message }, { status });
}
