import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { buildSelectedCitationHierarchy } from "../lib/citation-hierarchy.ts";
import { compareCitationTrackerCandidates } from "../lib/citation-tracker-sort.ts";

const root = new URL("../", import.meta.url);

test("stores Papermap data through local database API routes", async () => {
  const [page, layout, stylesheet, arxivRoute, libraryRoute, notesRoute, semanticScholarRoute, citationTrackerRoute, citationTrackerDatabase, schema, hosting, semanticScholar] = await Promise.all([
    readFile(new URL("app/page.tsx", root), "utf8"),
    readFile(new URL("app/layout.tsx", root), "utf8"),
    readFile(new URL("app/globals.css", root), "utf8"),
    readFile(new URL("app/api/arxiv/route.ts", root), "utf8"),
    readFile(new URL("app/api/library/route.ts", root), "utf8"),
    readFile(new URL("app/api/notes/route.ts", root), "utf8"),
    readFile(new URL("app/api/semantic-scholar/route.ts", root), "utf8"),
    readFile(new URL("app/api/citation-tracker/route.ts", root), "utf8"),
    readFile(new URL("db/citation-tracker.ts", root), "utf8"),
    readFile(new URL("db/schema.ts", root), "utf8"),
    readFile(new URL(".openai/hosting.json", root), "utf8"),
    readFile(new URL("lib/semantic-scholar.ts", root), "utf8"),
  ]);

  assert.match(page, /fetch\("\/api\/library"/);
  assert.match(page, /fetch\("\/api\/notes"/);
  assert.match(page, /function deleteProject\(projectId: string\)/);
  assert.match(page, /className="delete-project-button"/);
  assert.match(page, /buildPaperRecommendations/);
  assert.match(page, /className="recommendation-list"/);
  assert.match(page, /type ActiveView = "graph" \| "library" \| "recommendations" \| "tracker"/);
  assert.match(page, /className="nav-new-badge">NEW/);
  assert.match(page, /className="tracker-list"/);
  assert.match(page, /Save & check citations/);
  assert.match(page, /compareCitationTrackerCandidates/);
  assert.match(page, /\["high", "medium", "low"\]/);
  assert.match(page, /openRecommendedPaper\(candidate\)/);
  assert.match(page, /function semanticScholarPaperId/);
  assert.match(page, /match\?\.\[1\] \?\? ""/);
  assert.match(page, /fetch\(`\/api\/semantic-scholar\?paperId=/);
  assert.match(page, /\(arxivUrl \|\| semanticScholarUrl\) && <button onClick=/);
  assert.match(page, /importPaperLink\(draft\.arxiv\)/);
  assert.match(page, /citationLookup\?\.semanticScholarId \|\| paperData\.semanticScholarId/);
  assert.match(page, /selectedSemanticScholarUrl && <a href=/);
  assert.match(page, /is-cited-reference/);
  assert.match(page, /buildSelectedCitationHierarchy\(scopedEdges, selectedId\)\.edges/);
  assert.match(page, /className={`hierarchy-toggle/);
  assert.match(page, /aria-pressed={hierarchicalView}/);
  assert.match(page, /highlightAll={hierarchicalView}/);
  assert.match(page, /const gapDistance = Math\.max\(0, centerDistance - boundaryDistance \* 2\)/);
  assert.match(page, /const bidirectionalClearance = Math\.min\(15, Math\.max\(8, \(gapDistance - 3\) \/ 2\)\)/);
  assert.match(page, /Math\.max\(edge\.bidirectional \? 3 : 2,/);
  assert.match(stylesheet, /\.paper-node\.is-selected \{[^}]*background: #eef0ff/);
  assert.match(page, /paper\.read \? "is-read" : ""/);
  assert.match(stylesheet, /\.paper-node\.is-read::after \{[^}]*background: #55a774/);
  assert.match(page, /function toggleReadStatus\(\)/);
  assert.match(page, /const NOTE_SAVE_DEBOUNCE_MS = 1_000/);
  assert.match(page, /function PaperNoteEditor\(/);
  assert.match(page, /}, NOTE_SAVE_DEBOUNCE_MS\)/);
  assert.match(page, /<PaperNoteEditor/);
  assert.doesNotMatch(page, /function updateNote\(/);
  assert.match(page, /const scopedPapers = useMemo\(/);
  assert.match(page, /const graphLayout = useMemo\(/);
  assert.match(page, /const startingLane = columnIndex % 4/);
  assert.match(page, /const y = 58 \+ \(startingLane \+ rowIndex\) \* 140/);
  assert.doesNotMatch(page, /Math\.floor\(rowIndex \/ 4\)/);
  assert.match(page, /selected\.read \? "Read" : "Unread"/);
  assert.match(page, /className="detail-resizer"/);
  assert.match(page, /function startDetailResize/);
  assert.match(page, /className="add-venue-badge"/);
  assert.match(page, /function saveVenue/);
  assert.match(page, /function primaryVenue/);
  assert.match(page, /paper\.venueRecognition \? ` · \$\{paper\.venueRecognition\}`/);
  assert.match(page, /primaryVenue\(paper\)/);
  assert.doesNotMatch(page, /All papers|changeScope\("all"\)/);
  assert.match(page, /"CVPR" \| "ECCV" \| "ICCV" \| "ICML" \| "NeurIPS" \| "SIGGRAPH" \| "AAAI" \| "ICLR"/);
  assert.equal((page.match(/recognitions: \[[^\]]*"Workshop"[^\]]*\]/g) ?? []).length, 8);
  assert.match(page, /Workshop: "Conference workshop presentation"/);
  assert.match(layout, /<html lang="en">/);
  assert.doesNotMatch(page.replace(/가-힣/g, ""), /[가-힣]/);
  assert.doesNotMatch(layout, /[가-힣]/);
  assert.doesNotMatch(arxivRoute, /[가-힣]/);
  assert.doesNotMatch(libraryRoute, /[가-힣]/);
  assert.doesNotMatch(notesRoute, /[가-힣]/);
  assert.doesNotMatch(semanticScholarRoute, /[가-힣]/);
  assert.match(libraryRoute, /export async function GET/);
  assert.match(libraryRoute, /export async function POST/);
  assert.match(libraryRoute, /export async function PUT/);
  assert.match(libraryRoute, /export async function PATCH/);
  assert.match(notesRoute, /export async function PUT/);
  assert.match(semanticScholarRoute, /semanticScholarFetch/);
  assert.match(semanticScholarRoute, /references\.paperId/);
  assert.match(semanticScholarRoute, /citationLookup/);
  assert.match(citationTrackerRoute, /TRACKER_REFRESH_INTERVAL_MS = 24 \* 60 \* 60 \* 1_000/);
  assert.match(citationTrackerRoute, /\/citations\?fields=/);
  assert.match(citationTrackerRoute, /MAX_CITATIONS_PER_TRACKED_PAPER = 5_000/);
  assert.match(citationTrackerRoute, /export async function PATCH/);
  assert.match(citationTrackerDatabase, /firstSeenAt/);
  assert.match(citationTrackerDatabase, /markCitationTrackerViewed/);
  assert.match(schema, /sqliteTable\("projects"/);
  assert.match(schema, /sqliteTable\("papers"/);
  assert.match(schema, /read: integer\("read"/);
  assert.match(schema, /venueConference: text\("venue_conference"/);
  assert.match(schema, /venueRecognition: text\("venue_recognition"/);
  assert.match(schema, /sqliteTable\("notes"/);
  assert.match(schema, /sqliteTable\("citation_trackers"/);
  assert.match(semanticScholar, /MIN_REQUEST_INTERVAL_MS = 1_100/);
  assert.match(semanticScholar, /MAX_RATE_LIMIT_RETRIES = 3/);
  assert.match(semanticScholar, /response\.status !== 429/);
  assert.match(semanticScholar, /requestQueue/);
  assert.equal(JSON.parse(hosting).d1, "DB");
});

test("sorts citation tracker candidates by rating status, relevance, and tracked citation count", () => {
  const candidates = [
    { title: "Low", relevance: "low", citedTrackedPaperCount: 9, firstSeenAt: "2026-08-10T00:00:00.000Z" },
    { title: "Unrated one", relevance: null, citedTrackedPaperCount: 1, firstSeenAt: "2026-08-11T00:00:00.000Z" },
    { title: "High one", relevance: "high", citedTrackedPaperCount: 1, firstSeenAt: "2026-08-10T00:00:00.000Z" },
    { title: "Medium", relevance: "medium", citedTrackedPaperCount: 8, firstSeenAt: "2026-08-10T00:00:00.000Z" },
    { title: "High three", relevance: "high", citedTrackedPaperCount: 3, firstSeenAt: "2026-08-09T00:00:00.000Z" },
    { title: "Unrated four", relevance: null, citedTrackedPaperCount: 4, firstSeenAt: "2026-08-09T00:00:00.000Z" },
  ];

  assert.deepEqual(candidates.sort(compareCitationTrackerCandidates).map((candidate) => candidate.title), [
    "Unrated four",
    "Unrated one",
    "High three",
    "High one",
    "Medium",
    "Low",
  ]);
});

test("builds hierarchy from the selected paper and keeps only adjacent levels", () => {
  const edges = [
    { from: "B", to: "A" },
    { from: "C", to: "A" },
    { from: "D", to: "A" },
    { from: "C", to: "B" },
    { from: "E", to: "C" },
    { from: "unrelated", to: "later" },
    { from: "A", to: "F" },
    { from: "A", to: "G" },
    { from: "F", to: "G" },
    { from: "G", to: "H" },
  ];

  const hierarchy = buildSelectedCitationHierarchy(edges, "A");
  assert.deepEqual(Object.fromEntries(hierarchy.referenceLevels), { A: 0, B: 1, C: 2, D: 1 });
  assert.deepEqual(Object.fromEntries(hierarchy.citingLevels), { A: 0, F: 1, G: 2 });
  assert.deepEqual(hierarchy.edges, [
    { from: "B", to: "A" },
    { from: "D", to: "A" },
    { from: "C", to: "B" },
    { from: "A", to: "F" },
    { from: "F", to: "G" },
  ]);

  const selectedB = buildSelectedCitationHierarchy(edges, "B");
  assert.deepEqual(Object.fromEntries(selectedB.referenceLevels), { B: 0, C: 1 });
  assert.deepEqual(Object.fromEntries(selectedB.citingLevels), { B: 0, A: 1 });
  assert.deepEqual(selectedB.edges, [
    { from: "C", to: "B" },
    { from: "B", to: "A" },
  ]);
});

test("keeps selection-reciprocal papers at level zero with only their selected-paper pair", () => {
  const hierarchy = buildSelectedCitationHierarchy([
    { from: "B", to: "A" },
    { from: "C", to: "A" },
    { from: "A", to: "B" },
    { from: "B", to: "C" },
    { from: "C", to: "B" },
  ], "A");

  assert.deepEqual(Object.fromEntries(hierarchy.referenceLevels), { A: 0, B: 0, C: 1 });
  assert.deepEqual(Object.fromEntries(hierarchy.citingLevels), { A: 0, B: 0 });
  assert.deepEqual(hierarchy.edges, [
    { from: "C", to: "A" },
    { from: "B", to: "A" },
    { from: "A", to: "B" },
  ]);
  assert.equal(hierarchy.edges.some((edge) =>
    (edge.from === "B" && edge.to === "C") || (edge.from === "C" && edge.to === "B")), false);
});

test("isolates every paper that reciprocally cites the selection from hierarchy edges", () => {
  const hierarchy = buildSelectedCitationHierarchy([
    { from: "B", to: "A" },
    { from: "A", to: "B" },
    { from: "C", to: "A" },
    { from: "A", to: "C" },
    { from: "D", to: "A" },
    { from: "D", to: "B" },
    { from: "B", to: "D" },
    { from: "C", to: "D" },
  ], "A");

  assert.deepEqual(Object.fromEntries(hierarchy.referenceLevels), { A: 0, B: 0, C: 0, D: 1 });
  assert.deepEqual(Object.fromEntries(hierarchy.citingLevels), { A: 0, B: 0, C: 0 });
  assert.deepEqual(hierarchy.edges, [
    { from: "D", to: "A" },
    { from: "B", to: "A" },
    { from: "A", to: "B" },
    { from: "C", to: "A" },
    { from: "A", to: "C" },
  ]);
});

test("uses browser storage only for one-time legacy migration", async () => {
  const page = await readFile(new URL("app/page.tsx", root), "utf8");
  const storageWrites = page.match(/localStorage\.setItem/g) ?? [];
  const storageReads = page.match(/localStorage\.getItem/g) ?? [];
  const storageRemovals = page.match(/localStorage\.removeItem/g) ?? [];

  assert.equal(storageWrites.length, 0);
  assert.equal(storageReads.length, 1);
  assert.equal(storageRemovals.length, 1);
  assert.match(page, /if \(!current\.initialized\)/);
});
