"use client";

import { CSSProperties, FormEvent, KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent, useEffect, useMemo, useRef, useState } from "react";
import { buildSelectedCitationHierarchy } from "@/lib/citation-hierarchy";
import { compareCitationTrackerCandidates } from "@/lib/citation-tracker-sort";

type Project = {
  id: string;
  name: string;
  color: string;
};

type PaperReference = {
  title: string;
  semanticScholarId: string;
  arxivId: string;
  doi: string;
};

type PaperRecommendation = PaperReference & {
  citedByCount: number;
  citingPaperTitles: string[];
};

type TrackerRelevance = "high" | "medium" | "low";

type TrackerCandidate = PaperReference & {
  authors: string;
  year: number | null;
  venue: string;
  url: string;
  citationCount: number;
  trackedPaperIds: string[];
  relevance: TrackerRelevance | null;
  firstSeenAt: string;
  lastSeenAt: string;
  citedTrackedPaperCount: number;
  trackedPaperTitles: string[];
  isNew: boolean;
};

type CitationTrackerResponse = {
  projectId: string;
  trackedPapers: Array<{
    paperId: string;
    title: string;
    shortTitle: string;
    semanticScholarId: string;
  }>;
  candidates: TrackerCandidate[];
  lastCheckedAt: string | null;
  lastViewedAt: string | null;
  lastError: string | null;
  newCount: number;
  refreshed?: boolean;
  nextCheckAt?: string | null;
  error?: string;
};

type ActiveView = "graph" | "library" | "recommendations" | "tracker";

type CitationLookup = {
  status: "loaded" | "unavailable";
  provider: "semantic-scholar";
  semanticScholarId?: string;
  arxivId?: string;
  doi?: string;
  citationCount?: number;
  references: PaperReference[];
  message?: string;
};

type ConferenceName = "CVPR" | "ECCV" | "ICCV" | "ICML" | "NeurIPS" | "SIGGRAPH" | "AAAI" | "ICLR";

type VenueDraft = {
  conference: ConferenceName;
  year: string;
  recognition: string;
};

type Paper = {
  id: string;
  shortTitle: string;
  title: string;
  authors: string;
  year: number;
  month: number;
  venue: string;
  venueConference?: ConferenceName;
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
  references?: PaperReference[];
  citationLookupStatus?: CitationLookup["status"];
};

type Edge = { from: string; to: string };
type DisplayEdge = Edge & { bidirectional: boolean };

type PaperDraft = {
  arxiv: string;
  semanticScholarId: string;
  title: string;
  authors: string;
  venue: string;
  year: string;
  month: string;
  pdf: string;
  abstract: string;
  note: string;
  projectId: string;
};

type PaperImportData = Partial<PaperDraft> & {
  arxivId?: string;
  citationLookup?: CitationLookup;
  error?: string;
};

type LibraryResponse = {
  initialized: boolean;
  projects: Project[];
  papers: Paper[];
  notes: Record<string, string>;
  detailPanelWidth?: number;
  error?: string;
};

const LEGACY_STORAGE_KEYS = [
  "papermap-notes",
  "papermap-custom-papers",
  "papermap-projects",
  "papermap-project-assignments",
  "papermap-deleted-paper-ids",
  "papermap-paper-date-overrides",
];

const NOTE_SAVE_DEBOUNCE_MS = 1_000;

const EMPTY_TRACKER_STATE: CitationTrackerResponse = {
  projectId: "",
  trackedPapers: [],
  candidates: [],
  lastCheckedAt: null,
  lastViewedAt: null,
  lastError: null,
  newCount: 0,
};

const INITIAL_PROJECTS: Project[] = [
  { id: "foundation", name: "Foundation Models", color: "#5967D8" },
  { id: "vision", name: "Vision Models", color: "#B47CB6" },
];

const EMPTY_DRAFT: PaperDraft = {
  arxiv: "",
  semanticScholarId: "",
  title: "",
  authors: "",
  venue: "",
  year: "",
  month: "",
  pdf: "",
  abstract: "",
  note: "",
  projectId: "foundation",
};

const CONFERENCE_OPTIONS: Array<{ name: ConferenceName; recognitions: string[] }> = [
  { name: "CVPR", recognitions: ["Poster", "Highlight", "Oral", "Best Paper", "Workshop"] },
  { name: "ECCV", recognitions: ["Poster", "Spotlight", "Oral", "Best Paper", "Workshop"] },
  { name: "ICCV", recognitions: ["Poster", "Highlight", "Oral", "Best Paper", "Workshop"] },
  { name: "ICML", recognitions: ["Poster", "Spotlight", "Oral", "Outstanding Paper", "Workshop"] },
  { name: "NeurIPS", recognitions: ["Poster", "Spotlight", "Oral", "Best Paper", "Workshop"] },
  { name: "SIGGRAPH", recognitions: ["Conference Paper", "Journal Paper", "Honorable Mention", "Best Paper", "Workshop"] },
  { name: "AAAI", recognitions: ["Poster", "Spotlight", "Oral", "Distinguished Paper", "Outstanding Paper", "Workshop"] },
  { name: "ICLR", recognitions: ["Poster", "Spotlight", "Oral", "Outstanding Paper", "Workshop"] },
];

const RECOGNITION_DESCRIPTIONS: Record<string, string> = {
  Poster: "Standard poster presentation",
  Highlight: "Highlighted paper presentation",
  Spotlight: "Spotlight presentation",
  Oral: "Oral presentation",
  "Conference Paper": "Conference paper track",
  "Journal Paper": "ACM TOG journal track",
  "Honorable Mention": "Honorable mention award",
  "Best Paper": "Best paper award",
  "Distinguished Paper": "Distinguished paper recognition",
  "Outstanding Paper": "Outstanding paper recognition",
  Workshop: "Conference workshop presentation",
};

const VENUE_YEARS = Array.from(
  { length: new Date().getFullYear() - 1979 },
  (_, index) => new Date().getFullYear() + 1 - index,
);

const EMPTY_VENUE_DRAFT: VenueDraft = {
  conference: "CVPR",
  year: String(new Date().getFullYear()),
  recognition: "Poster",
};

const INITIAL_PAPERS: Paper[] = [
  {
    id: "attention",
    shortTitle: "Attention is All You Need",
    title: "Attention Is All You Need",
    authors: "Ashish Vaswani et al.",
    year: 2017,
    month: 6,
    venue: "NeurIPS 2017",
    abstract:
      "Introduces the Transformer, an architecture built entirely on attention without recurrence or convolution. It improves training parallelism while achieving strong machine translation results and became the foundation of later large language models.",
    arxiv: "https://arxiv.org/abs/1706.03762",
    pdf: "https://arxiv.org/pdf/1706.03762",
    citations: 148230,
    x: 363,
    y: 270,
    accent: "#5967D8",
    projectId: "foundation",
  },
  {
    id: "bert",
    shortTitle: "BERT",
    title: "BERT: Pre-training of Deep Bidirectional Transformers for Language Understanding",
    authors: "Jacob Devlin et al.",
    year: 2018,
    month: 10,
    venue: "NAACL 2019",
    abstract:
      "Introduces bidirectional Transformer pre-training that jointly uses left and right context at every layer. With simple fine-tuning, it achieves strong results across a wide range of natural language understanding tasks.",
    arxiv: "https://arxiv.org/abs/1810.04805",
    pdf: "https://arxiv.org/pdf/1810.04805",
    citations: 126410,
    x: 676,
    y: 139,
    accent: "#E0755D",
    projectId: "foundation",
  },
  {
    id: "gpt3",
    shortTitle: "Language Models are Few-Shot Learners",
    title: "Language Models are Few-Shot Learners",
    authors: "Tom B. Brown et al.",
    year: 2020,
    month: 5,
    venue: "NeurIPS 2020",
    abstract:
      "Demonstrates that a 175-billion-parameter language model can perform many natural language tasks from a few examples in the prompt, without gradient updates.",
    arxiv: "https://arxiv.org/abs/2005.14165",
    pdf: "https://arxiv.org/pdf/2005.14165",
    citations: 39260,
    x: 685,
    y: 384,
    accent: "#2E9678",
    projectId: "foundation",
  },
  {
    id: "vit",
    shortTitle: "An Image is Worth 16×16 Words",
    title: "An Image is Worth 16×16 Words: Transformers for Image Recognition at Scale",
    authors: "Alexey Dosovitskiy et al.",
    year: 2020,
    month: 10,
    venue: "ICLR 2021",
    abstract:
      "Splits images into sequences of patches and feeds them directly into a standard Transformer. With large-scale pre-training, Vision Transformer becomes competitive with convolutional networks for image recognition.",
    arxiv: "https://arxiv.org/abs/2010.11929",
    pdf: "https://arxiv.org/pdf/2010.11929",
    citations: 52610,
    x: 371,
    y: 524,
    accent: "#B47CB6",
    projectId: "vision",
  },
  {
    id: "seq2seq",
    shortTitle: "Sequence to Sequence Learning",
    title: "Sequence to Sequence Learning with Neural Networks",
    authors: "Ilya Sutskever et al.",
    year: 2014,
    month: 9,
    venue: "NeurIPS 2014",
    abstract:
      "Introduces an end-to-end sequence learning method that uses two deep LSTMs to encode an input sequence into a fixed-length representation and generate an output sequence.",
    arxiv: "https://arxiv.org/abs/1409.3215",
    pdf: "https://arxiv.org/pdf/1409.3215",
    citations: 38220,
    x: 66,
    y: 86,
    accent: "#D4974F",
    projectId: "foundation",
  },
  {
    id: "neuralmt",
    shortTitle: "Neural Machine Translation",
    title: "Neural Machine Translation by Jointly Learning to Align and Translate",
    authors: "Dzmitry Bahdanau et al.",
    year: 2014,
    month: 9,
    venue: "ICLR 2015",
    abstract:
      "Introduces attention-based alignment that dynamically searches relevant parts of the source sentence during translation, reducing the bottleneck of a fixed-length representation.",
    arxiv: "https://arxiv.org/abs/1409.0473",
    pdf: "https://arxiv.org/pdf/1409.0473",
    citations: 31240,
    x: 63,
    y: 300,
    accent: "#5F9AAB",
    projectId: "foundation",
  },
  {
    id: "elmo",
    shortTitle: "Deep Contextualized Word Representations",
    title: "Deep Contextualized Word Representations",
    authors: "Matthew E. Peters et al.",
    year: 2018,
    month: 2,
    venue: "NAACL 2018",
    abstract:
      "Builds word representations from the internal states of a bidirectional language model over the full sentence, capturing both contextual meaning and syntax.",
    arxiv: "https://arxiv.org/abs/1802.05365",
    pdf: "https://arxiv.org/pdf/1802.05365",
    citations: 27180,
    x: 372,
    y: 53,
    accent: "#70945A",
    projectId: "foundation",
  },
  {
    id: "resnet",
    shortTitle: "Deep Residual Learning",
    title: "Deep Residual Learning for Image Recognition",
    authors: "Kaiming He et al.",
    year: 2015,
    month: 12,
    venue: "CVPR 2016",
    abstract:
      "Uses residual connections to make very deep neural networks easier to optimize, becoming a standard backbone for image recognition and many other vision tasks.",
    arxiv: "https://arxiv.org/abs/1512.03385",
    pdf: "https://arxiv.org/pdf/1512.03385",
    citations: 224650,
    x: 70,
    y: 527,
    accent: "#C36B87",
    projectId: "vision",
  },
];

const INITIAL_EDGES: Edge[] = [
  { from: "seq2seq", to: "attention" },
  { from: "neuralmt", to: "attention" },
  { from: "attention", to: "bert" },
  { from: "attention", to: "gpt3" },
  { from: "attention", to: "vit" },
  { from: "elmo", to: "bert" },
  { from: "bert", to: "gpt3" },
  { from: "resnet", to: "vit" },
];

function normalizeArxivId(value?: string) {
  if (!value) return "";
  const match = value.match(/(?:arxiv\.org\/(?:abs|pdf)\/)?((?:\d{4}\.\d{4,5}|[a-z-]+(?:\.[A-Z]{2})?\/\d{7})(?:v\d+)?)/i);
  return (match?.[1] ?? "").replace(/\.pdf$/i, "").replace(/v\d+$/i, "").toLowerCase();
}

function dateFromArxivIdentifier(value?: string) {
  const id = normalizeArxivId(value);
  const match = id.match(/^(\d{2})(\d{2})\./) ?? id.match(/\/(\d{2})(\d{2})\d{3}$/);
  if (!match) return null;
  const shortYear = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12) return null;
  return { year: shortYear >= 91 ? 1900 + shortYear : 2000 + shortYear, month };
}

function formatPaperDate(paper: Pick<Paper, "year" | "month">) {
  return `${paper.year}.${String(paper.month).padStart(2, "0")}`;
}

function primaryVenue(paper: Pick<Paper, "venue" | "venueConference" | "venueYear" | "venueRecognition">) {
  return paper.venueConference && paper.venueYear
    ? `${paper.venueConference} ${paper.venueYear}${paper.venueRecognition ? ` · ${paper.venueRecognition}` : ""}`
    : paper.venue;
}

function stripLegacyPaperType(paper: Paper & { category?: unknown }) {
  const cleaned = { ...paper };
  delete cleaned.category;
  return cleaned;
}

function readLegacyBrowserLibrary() {
  function readJson<T>(key: string, fallback: T): T {
    try {
      const value = window.localStorage.getItem(key);
      return value ? JSON.parse(value) as T : fallback;
    } catch {
      return fallback;
    }
  }

  const storedProjects = readJson<Project[]>("papermap-projects", INITIAL_PROJECTS);
  const projects = Array.isArray(storedProjects) && storedProjects.length ? storedProjects : INITIAL_PROJECTS;
  const assignments = readJson<Record<string, string>>("papermap-project-assignments", {});
  const deletedPaperIds = new Set(readJson<string[]>("papermap-deleted-paper-ids", []));
  const dateOverrides = readJson<Record<string, { year: number; month: number }>>("papermap-paper-date-overrides", {});
  const initialPapers = INITIAL_PAPERS
    .filter((paper) => !deletedPaperIds.has(paper.id))
    .map((paper) => ({ ...paper, ...dateOverrides[paper.id], projectId: assignments[paper.id] ?? paper.projectId }));
  const storedPapers = readJson<Array<Paper & { category?: unknown }>>("papermap-custom-papers", []);
  const customPapers = Array.isArray(storedPapers)
    ? storedPapers
      .filter((paper) => paper?.id && !deletedPaperIds.has(paper.id))
      .map((paper) => {
        const cleanedPaper = stripLegacyPaperType(paper);
        const inferredDate = dateFromArxivIdentifier(cleanedPaper.arxivId || cleanedPaper.arxiv);
        return {
          ...cleanedPaper,
          year: dateOverrides[cleanedPaper.id]?.year ?? inferredDate?.year ?? cleanedPaper.year ?? new Date().getFullYear(),
          month: dateOverrides[cleanedPaper.id]?.month ?? inferredDate?.month ?? cleanedPaper.month ?? 1,
          projectId: assignments[cleanedPaper.id] ?? cleanedPaper.projectId ?? projects[0]?.id ?? "foundation",
        };
      })
    : [];

  return {
    projects,
    papers: [...initialPapers, ...customPapers.filter((paper) => !initialPapers.some((initial) => initial.id === paper.id))],
    notes: readJson<Record<string, string>>("papermap-notes", {}),
  };
}

function normalizeTitle(value?: string) {
  return (value ?? "")
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9가-힣]+/g, " ")
    .trim();
}

function semanticScholarPaperId(rawUrl: string) {
  try {
    const url = new URL(rawUrl);
    if (!/(^|\.)semanticscholar\.org$/i.test(url.hostname)) return "";
    return url.pathname.match(/\/paper\/(?:[^/]+\/)?([0-9a-f]{40})(?:\/|$)/i)?.[1] ?? "";
  } catch {
    return "";
  }
}

function paperMatchesReference(paper: Paper, reference: PaperReference) {
  if (reference.semanticScholarId && paper.semanticScholarId === reference.semanticScholarId) return true;
  if (reference.arxivId && normalizeArxivId(paper.arxivId || paper.arxiv) === normalizeArxivId(reference.arxivId)) return true;
  if (reference.doi && paper.doi?.toLowerCase() === reference.doi.toLowerCase()) return true;

  const paperTitle = normalizeTitle(paper.title);
  const referenceTitle = normalizeTitle(reference.title);
  return Boolean(paperTitle && referenceTitle && paperTitle === referenceTitle);
}

function buildPaperRecommendations(sourcePapers: Paper[], registeredPapers: Paper[]) {
  const aggregated = new Map<string, PaperReference & { citingPaperIds: Set<string>; citingPaperTitles: string[] }>();

  for (const citingPaper of sourcePapers) {
    for (const reference of citingPaper.references ?? []) {
      if (registeredPapers.some((paper) => paperMatchesReference(paper, reference))) continue;
      const key = reference.semanticScholarId
        ? `s2:${reference.semanticScholarId}`
        : reference.arxivId
          ? `arxiv:${normalizeArxivId(reference.arxivId)}`
          : reference.doi
            ? `doi:${reference.doi.toLowerCase()}`
            : `title:${normalizeTitle(reference.title)}`;
      if (!key.split(":")[1]) continue;

      const existing = aggregated.get(key) ?? {
        ...reference,
        citingPaperIds: new Set<string>(),
        citingPaperTitles: [],
      };
      if (!existing.citingPaperIds.has(citingPaper.id)) {
        existing.citingPaperIds.add(citingPaper.id);
        existing.citingPaperTitles.push(citingPaper.shortTitle);
      }
      if (!existing.arxivId && reference.arxivId) existing.arxivId = reference.arxivId;
      if (!existing.doi && reference.doi) existing.doi = reference.doi;
      if (!existing.title && reference.title) existing.title = reference.title;
      aggregated.set(key, existing);
    }
  }

  return [...aggregated.values()]
    .map(({ citingPaperIds, ...recommendation }): PaperRecommendation => ({
      ...recommendation,
      citedByCount: citingPaperIds.size,
    }))
    .sort((a, b) => b.citedByCount - a.citedByCount || a.title.localeCompare(b.title));
}

function buildCitationEdges(papers: Paper[]) {
  const paperIds = new Set(papers.map((paper) => paper.id));
  const edges = new Map<string, Edge>();

  for (const edge of INITIAL_EDGES) {
    if (paperIds.has(edge.from) && paperIds.has(edge.to)) edges.set(`${edge.from}:${edge.to}`, edge);
  }

  for (const citingPaper of papers) {
    for (const reference of citingPaper.references ?? []) {
      const citedPaper = papers.find((candidate) => candidate.id !== citingPaper.id && paperMatchesReference(candidate, reference));
      if (!citedPaper) continue;
      const edge = { from: citedPaper.id, to: citingPaper.id };
      edges.set(`${edge.from}:${edge.to}`, edge);
    }
  }

  return [...edges.values()];
}

function collapseReciprocalEdges(edges: Edge[]) {
  const directedKeys = new Set(edges.map((edge) => `${edge.from}:${edge.to}`));
  const renderedPairs = new Set<string>();
  const displayEdges: DisplayEdge[] = [];

  for (const edge of edges) {
    const pairKey = [edge.from, edge.to].sort().join(":");
    const bidirectional = directedKeys.has(`${edge.to}:${edge.from}`);
    if (bidirectional && renderedPairs.has(pairKey)) continue;
    if (bidirectional) renderedPairs.add(pairKey);
    displayEdges.push({ ...edge, bidirectional });
  }

  return displayEdges;
}

function buildChronologicalLayout(papers: Paper[]) {
  const sorted = [...papers].sort((a, b) =>
    (a.year * 12 + a.month) - (b.year * 12 + b.month) || a.title.localeCompare(b.title),
  );
  const monthColumns = new Map<string, Paper[]>();

  for (const paper of sorted) {
    const key = `${paper.year}-${paper.month}`;
    monthColumns.set(key, [...(monthColumns.get(key) ?? []), paper]);
  }

  const positioned: Paper[] = [];
  let furthestY = 0;
  [...monthColumns.values()].forEach((column, columnIndex) => {
    const startingLane = columnIndex % 4;
    column.forEach((paper, rowIndex) => {
      const y = 58 + (startingLane + rowIndex) * 140;
      furthestY = Math.max(furthestY, y);
      positioned.push({ ...paper, x: 64 + columnIndex * 248, y });
    });
  });

  return {
    papers: positioned,
    width: Math.max(940, 128 + monthColumns.size * 248),
    height: Math.max(680, furthestY + 150),
  };
}

function initials(title: string) {
  return title
    .split(/\s+/)
    .filter((word) => word.length > 2)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
}

function CitationEdge({ edge, papers, selectedId, highlightAll = false }: { edge: DisplayEdge; papers: Paper[]; selectedId: string; highlightAll?: boolean }) {
  const from = papers.find((paper) => paper.id === edge.from);
  const to = papers.find((paper) => paper.id === edge.to);
  if (!from || !to) return null;

  const nodeHalfWidth = 91;
  const nodeHalfHeight = 57.5;
  const fromCenterX = from.x + nodeHalfWidth;
  const fromCenterY = from.y + nodeHalfHeight;
  const toCenterX = to.x + nodeHalfWidth;
  const toCenterY = to.y + nodeHalfHeight;
  const dx = toCenterX - fromCenterX;
  const dy = toCenterY - fromCenterY;
  const centerDistance = Math.sqrt(dx * dx + dy * dy);
  const unitX = dx / centerDistance;
  const unitY = dy / centerDistance;
  const boundaryDistance = Math.min(
    Math.abs(unitX) > 0.001 ? nodeHalfWidth / Math.abs(unitX) : Number.POSITIVE_INFINITY,
    Math.abs(unitY) > 0.001 ? nodeHalfHeight / Math.abs(unitY) : Number.POSITIVE_INFINITY,
  );
  const gapDistance = Math.max(0, centerDistance - boundaryDistance * 2);
  const bidirectionalClearance = Math.min(15, Math.max(8, (gapDistance - 3) / 2));
  const startClearance = edge.bidirectional ? bidirectionalClearance : 3;
  const endClearance = edge.bidirectional ? bidirectionalClearance : 11;
  const startOffset = boundaryDistance + startClearance;
  const endOffset = boundaryDistance + endClearance;
  const x1 = fromCenterX + unitX * startOffset;
  const y1 = fromCenterY + unitY * startOffset;
  const length = Math.max(edge.bidirectional ? 3 : 2, centerDistance - startOffset - endOffset);
  const angle = Math.atan2(dy, dx) * (180 / Math.PI);
  const active = highlightAll || edge.from === selectedId || edge.to === selectedId;

  return (
    <div
      className={`citation-edge ${edge.bidirectional ? "is-bidirectional" : ""} ${active ? "is-active" : ""}`}
      data-edge-from={edge.from}
      data-edge-to={edge.to}
      data-bidirectional={edge.bidirectional ? "true" : "false"}
      role="img"
      aria-label={edge.bidirectional
        ? `${from.shortTitle} and ${to.shortTitle} cite each other.`
        : `${from.shortTitle} to ${to.shortTitle}. ${to.shortTitle} cites ${from.shortTitle}.`}
      style={{
        left: `${x1}px`,
        top: `${y1}px`,
        width: `${length.toFixed(3)}px`,
        transform: `rotate(${angle.toFixed(3)}deg)`,
      }}
    />
  );
}

function PaperNoteEditor({
  paperId,
  paperTitle,
  initialValue,
  onSave,
}: {
  paperId: string;
  paperTitle: string;
  initialValue: string;
  onSave: (paperId: string, content: string) => Promise<boolean>;
}) {
  const [value, setValue] = useState(initialValue);
  const [saveState, setSaveState] = useState<"saved" | "pending" | "saving" | "error">("saved");
  const saveTimer = useRef<number | null>(null);
  const editVersion = useRef(0);
  const pendingNote = useRef({ content: initialValue, dirty: false });
  const onSaveRef = useRef(onSave);

  useEffect(() => {
    onSaveRef.current = onSave;
  }, [onSave]);

  useEffect(() => {
    if (!pendingNote.current.dirty) setValue(initialValue);
  }, [initialValue]);

  useEffect(() => () => {
    if (saveTimer.current !== null) window.clearTimeout(saveTimer.current);
    if (!pendingNote.current.dirty) return;
    pendingNote.current.dirty = false;
    void onSaveRef.current(paperId, pendingNote.current.content);
  }, [paperId]);

  function updateValue(nextValue: string) {
    const version = editVersion.current + 1;
    editVersion.current = version;
    pendingNote.current = { content: nextValue, dirty: true };
    setValue(nextValue);
    setSaveState("pending");
    if (saveTimer.current !== null) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(async () => {
      saveTimer.current = null;
      pendingNote.current.dirty = false;
      setSaveState("saving");
      const didSave = await onSaveRef.current(paperId, nextValue);
      if (version !== editVersion.current) return;
      if (!didSave) pendingNote.current.dirty = true;
      setSaveState(didSave ? "saved" : "error");
    }, NOTE_SAVE_DEBOUNCE_MS);
  }

  const statusText = saveState === "saved" ? "Saved" : saveState === "error" ? "Save failed" : "Saving…";

  return (
    <section className="detail-section note-section">
      <div className="section-heading">
        <h3>My notes</h3>
        <span className={`save-state ${saveState === "saved" ? "saved" : ""}`} aria-live="polite"><i /> {statusText}</span>
      </div>
      <textarea
        value={value}
        onChange={(event) => updateValue(event.target.value)}
        placeholder="Record key ideas, points to revisit, and connections to your research…"
        aria-label={`${paperTitle} notes`}
      />
    </section>
  );
}

export default function Home() {
  const [papers, setPapers] = useState<Paper[]>(INITIAL_PAPERS);
  const [projects, setProjects] = useState<Project[]>(INITIAL_PROJECTS);
  const [scopeId, setScopeId] = useState("foundation");
  const [selectedId, setSelectedId] = useState("attention");
  const [activeView, setActiveView] = useState<ActiveView>("graph");
  const [query, setQuery] = useState("");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [detailOpen, setDetailOpen] = useState(true);
  const [detailPanelWidth, setDetailPanelWidth] = useState(390);
  const [isResizingDetail, setIsResizingDetail] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [venueModalOpen, setVenueModalOpen] = useState(false);
  const [venueDraft, setVenueDraft] = useState<VenueDraft>(EMPTY_VENUE_DRAFT);
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [projectMenuOpen, setProjectMenuOpen] = useState(false);
  const [draft, setDraft] = useState<PaperDraft>(EMPTY_DRAFT);
  const [arxivStatus, setArxivStatus] = useState<"idle" | "loading" | "loaded" | "error">("idle");
  const [arxivMessage, setArxivMessage] = useState("");
  const [pendingCitationLookup, setPendingCitationLookup] = useState<CitationLookup | null>(null);
  const [zoom, setZoom] = useState(1);
  const [hierarchicalView, setHierarchicalView] = useState(false);
  const [toast, setToast] = useState("");
  const [isPanning, setIsPanning] = useState(false);
  const [databaseStatus, setDatabaseStatus] = useState<"loading" | "ready" | "error">("loading");
  const [trackerState, setTrackerState] = useState<CitationTrackerResponse>(EMPTY_TRACKER_STATE);
  const [trackerStatus, setTrackerStatus] = useState<"idle" | "loading" | "checking" | "saving" | "error">("idle");
  const [trackerModalOpen, setTrackerModalOpen] = useState(false);
  const [trackerDraftPaperIds, setTrackerDraftPaperIds] = useState<string[]>([]);
  const graphViewportRef = useRef<HTMLDivElement>(null);
  const workspaceRef = useRef<HTMLDivElement>(null);
  const detailPanelRef = useRef<HTMLElement>(null);
  const panState = useRef<{ pointerId: number; startX: number; startY: number; scrollLeft: number; scrollTop: number } | null>(null);
  const detailResizeState = useRef<{ pointerId: number; startX: number; startWidth: number; currentWidth: number } | null>(null);
  const librarySaveQueue = useRef<Promise<void>>(Promise.resolve());
  const panelWidthSaveTimer = useRef<number | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function hydrateFromDatabase() {
      try {
        const legacy = readLegacyBrowserLibrary();
        const response = await fetch("/api/library", { cache: "no-store" });
        const current = await response.json() as LibraryResponse;
        if (!response.ok) throw new Error(current.error || "Failed to open the local database.");

        let library = current;
        if (!current.initialized) {
          const migrationResponse = await fetch("/api/library", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(legacy),
          });
          library = await migrationResponse.json() as LibraryResponse;
          if (!migrationResponse.ok) throw new Error(library.error || "Failed to migrate existing data to the local database.");
        }

        if (cancelled) return;
        setProjects(library.projects);
        setPapers(library.papers);
        setNotes(library.notes);
        if (library.detailPanelWidth) setDetailPanelWidth(library.detailPanelWidth);
        const firstPaper = library.papers[0];
        if (!library.projects.some((project) => project.id === scopeId)) {
          setScopeId(library.projects[0]?.id ?? "");
        }
        if (!library.papers.some((paper) => paper.id === selectedId) && firstPaper) {
          setSelectedId(firstPaper.id);
        }
        setDetailOpen(Boolean(firstPaper));
        setDatabaseStatus("ready");
        LEGACY_STORAGE_KEYS.forEach((key) => window.localStorage.removeItem(key));
      } catch (error) {
        if (cancelled) return;
        setDatabaseStatus("error");
        setToast(error instanceof Error ? error.message : "Failed to open the local database.");
      }
    }

    void hydrateFromDatabase();
    return () => {
      cancelled = true;
      if (panelWidthSaveTimer.current !== null) window.clearTimeout(panelWidthSaveTimer.current);
    };
    // The initial client state is intentionally migrated only once on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const supportedPaperUrl = /arxiv\.org\/(abs|pdf)\//i.test(draft.arxiv) || Boolean(semanticScholarPaperId(draft.arxiv));
    if (!modalOpen || arxivStatus !== "idle" || !supportedPaperUrl) return;
    const timer = window.setTimeout(() => void importPaperLink(draft.arxiv), 550);
    return () => window.clearTimeout(timer);
  }, [arxivStatus, draft.arxiv, modalOpen]);

  const selected = papers.find((paper) => paper.id === selectedId) ?? papers[0];
  const selectedArxivId = normalizeArxivId(selected?.arxivId || selected?.arxiv);
  const selectedArxivUrl = selectedArxivId ? `https://arxiv.org/abs/${selectedArxivId}` : "";
  const selectedSemanticScholarUrl = selected?.semanticScholarId
    ? `https://www.semanticscholar.org/paper/${selected.semanticScholarId}`
    : "";
  const selectedPdfUrl = selected?.pdf && selected.pdf !== "#" ? selected.pdf : "";
  const resolvedScopeId = projects.some((project) => project.id === scopeId) ? scopeId : projects[0]?.id ?? "";
  const currentProject = projects.find((project) => project.id === resolvedScopeId);
  const scopedPapers = useMemo(
    () => papers.filter((paper) => paper.projectId === resolvedScopeId),
    [papers, resolvedScopeId],
  );
  const graphLayout = useMemo(() => buildChronologicalLayout(scopedPapers), [scopedPapers]);
  const graphPapers = graphLayout.papers;
  const citationEdges = useMemo(() => buildCitationEdges(papers), [papers]);
  const citedReferenceIds = new Set(citationEdges.filter((edge) => edge.to === selectedId).map((edge) => edge.from));
  const citingPaperIds = new Set(citationEdges.filter((edge) => edge.from === selectedId).map((edge) => edge.to));
  const recommendations = useMemo(
    () => buildPaperRecommendations(scopedPapers, papers),
    [scopedPapers, papers],
  );

  const visiblePapers = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return scopedPapers.filter((paper) => {
      const matchesQuery = !normalized || `${paper.title} ${paper.authors} ${primaryVenue(paper)} ${paper.venueRecognition ?? ""}`.toLowerCase().includes(normalized);
      return matchesQuery;
    });
  }, [scopedPapers, query]);

  const visibleIds = useMemo(() => new Set(visiblePapers.map((paper) => paper.id)), [visiblePapers]);
  const scopedEdges = useMemo(
    () => citationEdges.filter((edge) => visibleIds.has(edge.from) && visibleIds.has(edge.to)),
    [citationEdges, visibleIds],
  );
  const renderedEdges = useMemo(
    () => hierarchicalView ? buildSelectedCitationHierarchy(scopedEdges, selectedId).edges : scopedEdges,
    [hierarchicalView, scopedEdges, selectedId],
  );
  const displayEdges = useMemo(() => collapseReciprocalEdges(renderedEdges), [renderedEdges]);
  const normalizedQuery = query.trim().toLowerCase();
  const visibleRecommendations = recommendations.filter((paper) =>
    !normalizedQuery || `${paper.title} ${paper.doi} ${paper.arxivId}`.toLowerCase().includes(normalizedQuery),
  );
  const currentTrackerState = trackerState.projectId === resolvedScopeId ? trackerState : EMPTY_TRACKER_STATE;
  const trackerNewCount = currentTrackerState.newCount;
  const visibleTrackerCandidates = useMemo(() => {
    const registeredCandidates = currentTrackerState.candidates.filter((candidate) =>
      !papers.some((paper) => paperMatchesReference(paper, candidate)),
    );
    const filtered = registeredCandidates.filter((candidate) =>
      !normalizedQuery || `${candidate.title} ${candidate.authors} ${candidate.venue} ${candidate.doi} ${candidate.arxivId}`.toLowerCase().includes(normalizedQuery),
    );
    return [...filtered].sort(compareCitationTrackerCandidates);
  }, [currentTrackerState.candidates, normalizedQuery, papers]);

  useEffect(() => {
    if (databaseStatus !== "ready" || !resolvedScopeId || (activeView !== "graph" && activeView !== "tracker")) return;
    let cancelled = false;

    async function loadTracker() {
      const isMapCheck = activeView === "graph";
      setTrackerStatus(isMapCheck ? "checking" : "loading");
      try {
        const response = await fetch(isMapCheck
          ? "/api/citation-tracker"
          : `/api/citation-tracker?projectId=${encodeURIComponent(resolvedScopeId)}`, {
          ...(isMapCheck ? {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "refresh", projectId: resolvedScopeId }),
          } : {}),
          cache: "no-store",
        });
        const data = await response.json() as CitationTrackerResponse;
        if (!response.ok) throw new Error(data.error || "Failed to load the citation tracker.");
        if (cancelled) return;
        setTrackerState(isMapCheck ? data : { ...data, newCount: 0 });
        setTrackerStatus("idle");

        if (!isMapCheck && data.newCount > 0) {
          void fetch("/api/citation-tracker", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "viewed", projectId: resolvedScopeId }),
          });
        }
      } catch (error) {
        if (cancelled) return;
        setTrackerStatus("error");
        if (activeView === "tracker") setToast(error instanceof Error ? error.message : "Failed to load the citation tracker.");
      }
    }

    void loadTracker();
    return () => { cancelled = true; };
  }, [activeView, databaseStatus, resolvedScopeId]);

  function selectPaper(id: string) {
    setSelectedId(id);
    setDetailOpen(true);
  }

  function changeScope(nextScope: string) {
    setScopeId(nextScope);
    setProjectMenuOpen(false);
    const firstPaper = papers.find((paper) => paper.projectId === nextScope);
    if (firstPaper) setSelectedId(firstPaper.id);
    setDetailOpen(Boolean(firstPaper));
  }

  function changeView(view: ActiveView) {
    setActiveView(view);
    setDetailOpen(view === "graph" || view === "library" ? Boolean(selected) : false);
  }

  function startMapPan(event: ReactPointerEvent<HTMLDivElement>) {
    const target = event.target as HTMLElement;
    if (event.button !== 0 || target.closest("button, input, select, textarea, a")) return;
    panState.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      scrollLeft: event.currentTarget.scrollLeft,
      scrollTop: event.currentTarget.scrollTop,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    setIsPanning(true);
  }

  function moveMapPan(event: ReactPointerEvent<HTMLDivElement>) {
    const pan = panState.current;
    if (!pan || pan.pointerId !== event.pointerId) return;
    event.preventDefault();
    event.currentTarget.scrollLeft = pan.scrollLeft - (event.clientX - pan.startX);
    event.currentTarget.scrollTop = pan.scrollTop - (event.clientY - pan.startY);
  }

  function endMapPan(event: ReactPointerEvent<HTMLDivElement>) {
    if (panState.current?.pointerId !== event.pointerId) return;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    panState.current = null;
    setIsPanning(false);
  }

  function clampDetailPanelWidth(width: number) {
    const workspaceWidth = workspaceRef.current?.clientWidth ?? window.innerWidth;
    const maximum = Math.max(320, Math.min(620, workspaceWidth - 420));
    return Math.round(Math.min(maximum, Math.max(320, width)));
  }

  function scheduleDetailPanelWidthSave(width: number) {
    if (panelWidthSaveTimer.current !== null) window.clearTimeout(panelWidthSaveTimer.current);
    panelWidthSaveTimer.current = window.setTimeout(async () => {
      panelWidthSaveTimer.current = null;
      try {
        const response = await fetch("/api/library", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ detailPanelWidth: width }),
        });
        const data = await response.json() as { error?: string };
        if (!response.ok) throw new Error(data.error || "Failed to save panel width.");
      } catch (error) {
        setToast(error instanceof Error ? error.message : "Failed to save panel width.");
      }
    }, 250);
  }

  function startDetailResize(event: ReactPointerEvent<HTMLButtonElement>) {
    if (event.button !== 0) return;
    const currentWidth = detailPanelRef.current?.getBoundingClientRect().width ?? detailPanelWidth;
    detailResizeState.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startWidth: currentWidth,
      currentWidth,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    setIsResizingDetail(true);
    event.preventDefault();
  }

  function moveDetailResize(event: ReactPointerEvent<HTMLButtonElement>) {
    const resize = detailResizeState.current;
    if (!resize || resize.pointerId !== event.pointerId) return;
    const nextWidth = clampDetailPanelWidth(resize.startWidth + resize.startX - event.clientX);
    resize.currentWidth = nextWidth;
    setDetailPanelWidth(nextWidth);
    event.preventDefault();
  }

  function endDetailResize(event: ReactPointerEvent<HTMLButtonElement>) {
    const resize = detailResizeState.current;
    if (!resize || resize.pointerId !== event.pointerId) return;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    detailResizeState.current = null;
    setIsResizingDetail(false);
    scheduleDetailPanelWidthSave(resize.currentWidth);
  }

  function resizeDetailWithKeyboard(event: ReactKeyboardEvent<HTMLButtonElement>) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const currentWidth = detailPanelRef.current?.getBoundingClientRect().width ?? detailPanelWidth;
    const nextWidth = clampDetailPanelWidth(currentWidth + (event.key === "ArrowLeft" ? 20 : -20));
    setDetailPanelWidth(nextWidth);
    scheduleDetailPanelWidthSave(nextWidth);
  }

  function openPaperModal() {
    if (databaseStatus === "loading") {
      setToast("Opening the local database. Please wait.");
      return;
    }
    if (!projects.length) {
      setToast("Create a project before adding a paper.");
      setProjectModalOpen(true);
      return;
    }
    const targetProject = resolvedScopeId || projects[0]?.id || "foundation";
    setDraft({ ...EMPTY_DRAFT, projectId: targetProject });
    setArxivStatus("idle");
    setArxivMessage("");
    setPendingCitationLookup(null);
    setModalOpen(true);
  }

  function openRecommendedPaper(recommendation: PaperReference) {
    const arxivId = normalizeArxivId(recommendation.arxivId);
    const paperUrl = arxivId
      ? `https://arxiv.org/abs/${arxivId}`
      : recommendation.semanticScholarId
        ? `https://www.semanticscholar.org/paper/${recommendation.semanticScholarId}`
        : "";
    if (!paperUrl) return;
    const targetProject = resolvedScopeId || projects[0]?.id || "foundation";
    setDraft({
      ...EMPTY_DRAFT,
      arxiv: paperUrl,
      semanticScholarId: recommendation.semanticScholarId,
      title: recommendation.title,
      projectId: targetProject,
    });
    setArxivStatus("idle");
    setArxivMessage("");
    setPendingCitationLookup(null);
    setModalOpen(true);
  }

  function openTrackerManager() {
    setTrackerDraftPaperIds(currentTrackerState.trackedPapers.map((paper) => paper.paperId));
    setTrackerModalOpen(true);
  }

  function toggleTrackerDraftPaper(paperId: string) {
    setTrackerDraftPaperIds((current) => current.includes(paperId)
      ? current.filter((id) => id !== paperId)
      : [...current, paperId]);
  }

  async function saveTrackerSelection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTrackerStatus("saving");
    try {
      const saveResponse = await fetch("/api/citation-tracker", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId: resolvedScopeId, paperIds: trackerDraftPaperIds }),
      });
      const saved = await saveResponse.json() as CitationTrackerResponse;
      if (!saveResponse.ok) throw new Error(saved.error || "Failed to save tracked papers.");

      const refreshResponse = await fetch("/api/citation-tracker", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "refresh", projectId: resolvedScopeId }),
      });
      const refreshed = await refreshResponse.json() as CitationTrackerResponse;
      if (!refreshResponse.ok) throw new Error(refreshed.error || "Failed to check citing papers.");
      setTrackerState({ ...refreshed, newCount: 0 });
      setTrackerStatus("idle");
      setTrackerModalOpen(false);
      if (refreshed.newCount > 0) {
        void fetch("/api/citation-tracker", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "viewed", projectId: resolvedScopeId }),
        });
      }
      setToast(trackerDraftPaperIds.length
        ? `Tracking ${trackerDraftPaperIds.length} paper${trackerDraftPaperIds.length === 1 ? "" : "s"}. Citation updates are checked once per day.`
        : "Citation tracking cleared for this project.");
      window.setTimeout(() => setToast(""), 2600);
    } catch (error) {
      setTrackerStatus("error");
      setToast(error instanceof Error ? error.message : "Failed to save tracked papers.");
    }
  }

  async function setTrackerRelevance(semanticScholarId: string, relevance: TrackerRelevance) {
    const previous = trackerState;
    setTrackerState((current) => ({
      ...current,
      candidates: current.candidates.map((candidate) => candidate.semanticScholarId === semanticScholarId
        ? { ...candidate, relevance }
        : candidate),
    }));
    try {
      const response = await fetch("/api/citation-tracker", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "relevance", projectId: resolvedScopeId, semanticScholarId, relevance }),
      });
      const data = await response.json() as CitationTrackerResponse;
      if (!response.ok) throw new Error(data.error || "Failed to save relevance.");
    } catch (error) {
      setTrackerState(previous);
      setToast(error instanceof Error ? error.message : "Failed to save relevance.");
    }
  }

  function updateDraft(field: keyof PaperDraft, value: string) {
    setDraft((current) => ({ ...current, [field]: value }));
    if (field === "arxiv") {
      setArxivStatus("idle");
      setArxivMessage("");
      setPendingCitationLookup(null);
    }
  }

  async function importArxiv(rawUrl: string) {
    if (!/arxiv\.org\/(abs|pdf)\//i.test(rawUrl)) {
      setArxivStatus("error");
      setArxivMessage("Enter an arXiv abstract URL.");
      return null;
    }

    setArxivStatus("loading");
    setArxivMessage("Loading paper information from arXiv…");
    try {
      const response = await fetch(`/api/arxiv?url=${encodeURIComponent(rawUrl)}`);
      const data = await response.json() as PaperImportData;
      if (!response.ok) throw new Error(data.error || "Paper information was not found.");
      setDraft((current) => ({
        ...current,
        title: data.title ?? current.title,
        authors: data.authors ?? current.authors,
        venue: data.venue ?? current.venue,
        year: String(data.year ?? current.year),
        month: String(data.month ?? current.month),
        pdf: data.pdf ?? current.pdf,
        abstract: data.abstract ?? current.abstract,
      }));
      setPendingCitationLookup(data.citationLookup ?? null);
      setArxivStatus("loaded");
      if (data.citationLookup?.status === "loaded") {
        setArxivMessage(`Loaded paper information and ${data.citationLookup.references.length} references. Papers already in the map will connect automatically.`);
      } else {
        setArxivMessage(data.citationLookup?.message ?? "Paper information was loaded, but citation data could not be retrieved.");
      }
      return data;
    } catch (error) {
      setArxivStatus("error");
      setArxivMessage(error instanceof Error ? error.message : "Failed to load arXiv information.");
      return null;
    }
  }

  async function importSemanticScholar(rawUrl: string) {
    const paperId = semanticScholarPaperId(rawUrl);
    if (!paperId) {
      setArxivStatus("error");
      setArxivMessage("Enter a Semantic Scholar paper URL.");
      return null;
    }

    setArxivStatus("loading");
    setArxivMessage("Loading paper information from Semantic Scholar…");
    try {
      const response = await fetch(`/api/semantic-scholar?paperId=${encodeURIComponent(paperId)}`);
      const data = await response.json() as PaperImportData;
      if (!response.ok) throw new Error(data.error || "Paper information was not found.");
      setDraft((current) => ({
        ...current,
        arxiv: data.arxiv ?? current.arxiv,
        title: data.title ?? current.title,
        authors: data.authors ?? current.authors,
        venue: data.venue ?? current.venue,
        year: String(data.year ?? current.year),
        month: String(data.month ?? current.month),
        pdf: data.pdf ?? current.pdf,
        abstract: data.abstract ?? current.abstract,
      }));
      setPendingCitationLookup(data.citationLookup ?? null);
      setArxivStatus("loaded");
      setArxivMessage(`Loaded Semantic Scholar metadata and ${data.citationLookup?.references.length ?? 0} references. Papers already in the map will connect automatically.`);
      return data;
    } catch (error) {
      setArxivStatus("error");
      setArxivMessage(error instanceof Error ? error.message : "Failed to load Semantic Scholar information.");
      return null;
    }
  }

  function importPaperLink(rawUrl: string) {
    return semanticScholarPaperId(rawUrl) ? importSemanticScholar(rawUrl) : importArxiv(rawUrl);
  }

  function persistLibrary(nextProjects: Project[], nextPapers: Paper[]) {
    const body = JSON.stringify({ projects: nextProjects, papers: nextPapers });
    librarySaveQueue.current = librarySaveQueue.current
      .catch(() => undefined)
      .then(async () => {
        const response = await fetch("/api/library", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body,
        });
        const data = await response.json() as { error?: string };
        if (!response.ok) throw new Error(data.error || "Failed to save the local database.");
        setDatabaseStatus("ready");
      })
      .catch((error) => {
        setDatabaseStatus("error");
        setToast(error instanceof Error ? error.message : "Failed to save the local database.");
      });
    return librarySaveQueue.current;
  }

  async function persistNote(paperId: string, content: string) {
    try {
      const response = await fetch("/api/notes", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paperId, content }),
      });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw new Error(data.error || "Failed to save the note.");
      setNotes((current) => current[paperId] === content ? current : { ...current, [paperId]: content });
      setDatabaseStatus("ready");
      return true;
    } catch (error) {
      setDatabaseStatus("error");
      setToast(error instanceof Error ? error.message : "Failed to save the note.");
      return false;
    }
  }

  async function addPaper(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    let paperData = { ...draft };
    let citationLookup = pendingCitationLookup;
    let importedArxivId = normalizeArxivId(paperData.arxiv);
    if (!paperData.title.trim() && paperData.arxiv) {
      const imported = await importPaperLink(paperData.arxiv);
      if (!imported) return;
      paperData = {
        ...paperData,
        ...imported,
        year: String(imported.year ?? paperData.year),
        month: String(imported.month ?? paperData.month),
      };
      citationLookup = imported.citationLookup ?? null;
      importedArxivId = normalizeArxivId(imported.arxivId || paperData.arxiv);
    }
    if (!paperData.title.trim()) {
      setArxivStatus("error");
      setArxivMessage("Enter an arXiv or Semantic Scholar URL, or enter a paper title.");
      return;
    }

    const importedSemanticScholarId = citationLookup?.semanticScholarId || paperData.semanticScholarId;
    const duplicate = papers.find((paper) => {
      const existingArxivId = normalizeArxivId(paper.arxivId || paper.arxiv);
      return Boolean(
        (importedArxivId && existingArxivId === importedArxivId)
        || (importedSemanticScholarId && paper.semanticScholarId === importedSemanticScholarId),
      );
    });
    if (duplicate) {
      setArxivStatus("error");
      setArxivMessage("This paper is already registered in Papermap.");
      setSelectedId(duplicate.id);
      return;
    }

    const projectId = paperData.projectId || projects[0]?.id || "foundation";
    const projectPaperCount = papers.filter((paper) => paper.projectId === projectId).length;
    const positionIndex = projectPaperCount % 8;
    const positions = [
      { x: 365, y: 270 }, { x: 675, y: 120 }, { x: 675, y: 370 }, { x: 365, y: 515 },
      { x: 65, y: 95 }, { x: 65, y: 305 }, { x: 370, y: 55 }, { x: 70, y: 525 },
    ];
    const title = paperData.title.trim();
    const inferredDate = dateFromArxivIdentifier(importedArxivId || paperData.arxiv);
    const paper: Paper = {
      id: `custom-${Date.now()}`,
      shortTitle: title,
      title,
      authors: paperData.authors || "Authors not provided",
      year: Number(paperData.year) || inferredDate?.year || new Date().getFullYear(),
      month: Math.min(12, Math.max(1, Number(paperData.month) || inferredDate?.month || new Date().getMonth() + 1)),
      venue: paperData.venue || "arXiv preprint",
      abstract: paperData.abstract || "No abstract has been entered yet.",
      arxiv: paperData.arxiv || "#",
      pdf: paperData.pdf || "#",
      citations: citationLookup?.citationCount ?? 0,
      x: positions[positionIndex].x,
      y: positions[positionIndex].y,
      accent: "#5967D8",
      projectId,
      read: false,
      custom: true,
      semanticScholarId: importedSemanticScholarId,
      arxivId: citationLookup?.arxivId || importedArxivId,
      doi: citationLookup?.doi,
      references: citationLookup?.references ?? [],
      citationLookupStatus: citationLookup?.status,
    };
    const nextPapers = [...papers, paper];
    const matchedCitationCount = buildCitationEdges(nextPapers)
      .filter((edge) => edge.from === paper.id || edge.to === paper.id)
      .length;
    setPapers(nextPapers);
    void persistLibrary(projects, nextPapers);
    const initialNote = paperData.note;
    if (initialNote) {
      const nextNotes = { ...notes, [paper.id]: initialNote };
      setNotes(nextNotes);
      void persistNote(paper.id, initialNote);
    }
    setSelectedId(paper.id);
    setScopeId(projectId);
    setDetailOpen(true);
    setModalOpen(false);
    setToast(matchedCitationCount
      ? `Added the paper and automatically connected it to ${matchedCitationCount} existing paper${matchedCitationCount === 1 ? "" : "s"}.`
      : citationLookup?.status === "loaded"
        ? `Saved the paper and ${citationLookup.references.length} references.`
        : "Paper added to the project.");
    window.setTimeout(() => setToast(""), 2600);
  }

  function createProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get("projectName") || "").trim();
    if (!name) return;
    const colors = ["#5967D8", "#2E9678", "#E0755D", "#B47CB6", "#D4974F"];
    const project: Project = { id: `project-${Date.now()}`, name, color: colors[projects.length % colors.length] };
    const nextProjects = [...projects, project];
    setProjects(nextProjects);
    void persistLibrary(nextProjects, papers);
    setProjectModalOpen(false);
    setScopeId(project.id);
    setActiveView("graph");
    setDetailOpen(false);
    setToast(`Created the ${name} project.`);
    window.setTimeout(() => setToast(""), 2200);
  }

  function deleteProject(projectId: string) {
    const project = projects.find((item) => item.id === projectId);
    if (!project) return;
    const projectPapers = papers.filter((paper) => paper.projectId === projectId);
    const paperCountText = projectPapers.length
      ? ` It contains ${projectPapers.length} paper${projectPapers.length === 1 ? "" : "s"}; their notes and graph connections will also be deleted.`
      : " It is empty.";
    const confirmed = window.confirm(`Delete “${project.name}”?${paperCountText}`);
    if (!confirmed) return;

    const deletedPaperIds = new Set(projectPapers.map((paper) => paper.id));
    const nextProjects = projects.filter((item) => item.id !== projectId);
    const nextPapers = papers.filter((paper) => !deletedPaperIds.has(paper.id));
    const nextNotes = Object.fromEntries(Object.entries(notes).filter(([paperId]) => !deletedPaperIds.has(paperId)));

    const nextScope = resolvedScopeId === projectId ? nextProjects[0]?.id ?? "" : resolvedScopeId;
    const selectedWasDeleted = deletedPaperIds.has(selectedId);
    const availablePapers = nextPapers.filter((paper) => paper.projectId === nextScope);
    const nextSelected = selectedWasDeleted || resolvedScopeId === projectId ? availablePapers[0] : selected;

    setProjects(nextProjects);
    setPapers(nextPapers);
    setNotes(nextNotes);
    setScopeId(nextScope);
    setProjectMenuOpen(false);
    if (nextSelected) setSelectedId(nextSelected.id);
    setDetailOpen(Boolean(nextSelected));
    void persistLibrary(nextProjects, nextPapers);
    setToast(projectPapers.length
      ? `Deleted ${project.name} and ${projectPapers.length} paper${projectPapers.length === 1 ? "" : "s"}.`
      : `Deleted ${project.name}.`);
    window.setTimeout(() => setToast(""), 2400);
  }

  function movePaper(projectId: string) {
    const nextPapers = papers.map((paper) => paper.id === selected.id ? { ...paper, projectId } : paper);
    setPapers(nextPapers);
    void persistLibrary(projects, nextPapers);
    setScopeId(projectId);
    setToast("Moved the paper to another project.");
    window.setTimeout(() => setToast(""), 2000);
  }

  function toggleReadStatus() {
    if (!selected) return;
    const nextPapers = papers.map((paper) => paper.id === selected.id
      ? { ...paper, read: !paper.read }
      : paper);
    setPapers(nextPapers);
    void persistLibrary(projects, nextPapers);
  }

  function openVenueEditor() {
    if (!selected) return;
    const conference = CONFERENCE_OPTIONS.some((option) => option.name === selected.venueConference)
      ? selected.venueConference!
      : "CVPR";
    const conferenceOption = CONFERENCE_OPTIONS.find((option) => option.name === conference)!;
    const recognition = selected.venueRecognition && conferenceOption.recognitions.includes(selected.venueRecognition)
      ? selected.venueRecognition
      : conferenceOption.recognitions[0];
    setVenueDraft({
      conference,
      year: String(selected.venueYear ?? selected.year ?? new Date().getFullYear()),
      recognition,
    });
    setVenueModalOpen(true);
  }

  function updateVenueConference(conference: ConferenceName) {
    const recognition = CONFERENCE_OPTIONS.find((option) => option.name === conference)!.recognitions[0];
    setVenueDraft((current) => ({ ...current, conference, recognition }));
  }

  function saveVenue(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    const venueYear = Number(venueDraft.year);
    const conferenceOption = CONFERENCE_OPTIONS.find((option) => option.name === venueDraft.conference)!;
    if (!Number.isInteger(venueYear) || !VENUE_YEARS.includes(venueYear) || !conferenceOption.recognitions.includes(venueDraft.recognition)) {
      setToast("Please review the venue information.");
      return;
    }

    const nextPapers = papers.map((paper) => paper.id === selected.id
      ? {
        ...paper,
        venueConference: venueDraft.conference,
        venueYear,
        venueRecognition: venueDraft.recognition,
      }
      : paper);
    setPapers(nextPapers);
    void persistLibrary(projects, nextPapers);
    setVenueModalOpen(false);
    setToast(`Saved ${venueDraft.conference} ${venueYear} · ${venueDraft.recognition}.`);
    window.setTimeout(() => setToast(""), 2200);
  }

  function removeVenue() {
    if (!selected) return;
    const nextPapers = papers.map((paper) => paper.id === selected.id
      ? { ...paper, venueConference: undefined, venueYear: undefined, venueRecognition: undefined }
      : paper);
    setPapers(nextPapers);
    void persistLibrary(projects, nextPapers);
    setVenueModalOpen(false);
    setToast("Removed venue information.");
    window.setTimeout(() => setToast(""), 1800);
  }

  function updatePublicationDate(field: "year" | "month", input: HTMLInputElement) {
    if (!selected) return;
    const value = Number(input.value);
    const valid = field === "year"
      ? Number.isInteger(value) && value >= 1900 && value <= 2100
      : Number.isInteger(value) && value >= 1 && value <= 12;
    if (!valid) {
      input.value = String(selected[field]);
      return;
    }

    const updatedPaper = { ...selected, [field]: value };
    const nextPapers = papers.map((paper) => paper.id === selected.id ? updatedPaper : paper);
    setPapers(nextPapers);
    void persistLibrary(projects, nextPapers);
    setToast(`Updated the publication date to ${formatPaperDate(updatedPaper)}.`);
    window.setTimeout(() => setToast(""), 1800);
  }

  function deletePaper() {
    if (!selected) return;
    const confirmed = window.confirm(`Delete “${selected.shortTitle}”? Its saved notes and graph connections will also be deleted.`);
    if (!confirmed) return;

    const nextPapers = papers.filter((paper) => paper.id !== selected.id);
    const nextNotes = { ...notes };
    delete nextNotes[selected.id];

    setPapers(nextPapers);
    setNotes(nextNotes);
    void persistLibrary(projects, nextPapers);

    const remainingInScope = nextPapers.filter((paper) => paper.projectId === resolvedScopeId);
    const nextSelected = remainingInScope[0];
    if (nextSelected) setSelectedId(nextSelected.id);
    setDetailOpen(Boolean(nextSelected));
    setToast("Deleted the paper and its saved notes.");
    window.setTimeout(() => setToast(""), 2200);
  }

  const citedBy = citationEdges.filter((edge) => edge.from === selectedId)
    .map((edge) => papers.find((paper) => paper.id === edge.to))
    .filter(Boolean) as Paper[];
  const references = citationEdges.filter((edge) => edge.to === selectedId)
    .map((edge) => papers.find((paper) => paper.id === edge.from))
    .filter(Boolean) as Paper[];

  return (
    <main className="app-shell">
      <aside className="rail" aria-label="Primary navigation">
        <button className="brand-mark" aria-label="Papermap home" onClick={() => { changeScope(projects[0]?.id ?? "foundation"); setActiveView("graph"); }}>
          <span />
          <span />
          <span />
        </button>
        <nav className="rail-nav">
          <button className={activeView === "graph" ? "active" : ""} onClick={() => changeView("graph")} aria-label="Citation graph" title="Citation graph">
            <span className="nav-glyph graph-glyph" />
          </button>
          <button className={activeView === "library" ? "active" : ""} onClick={() => changeView("library")} aria-label="Paper library" title="Paper library">
            <span className="nav-glyph list-glyph" />
          </button>
          <button className={activeView === "recommendations" ? "active" : ""} onClick={() => changeView("recommendations")} aria-label="Paper recommendations" title="Paper recommendations">
            <span className="nav-glyph recommend-glyph">✦</span>
          </button>
          <button className={activeView === "tracker" ? "active" : ""} onClick={() => changeView("tracker")} aria-label="Citation tracker" title="Citation tracker">
            <span className="nav-glyph tracker-glyph">◎</span>
            {trackerNewCount > 0 && <span className="nav-new-badge">NEW</span>}
          </button>
        </nav>
        <button className="avatar" aria-label="Profile">SW</button>
      </aside>

      <section className="app-main">
        <header className="topbar">
          <div className="project-heading project-switcher">
            <span className="eyebrow">MY RESEARCH MAP</span>
            <button className="project-title" onClick={() => setProjectMenuOpen((open) => !open)} aria-expanded={projectMenuOpen}>
              {currentProject?.name ?? "Project"} <span aria-hidden>⌄</span>
            </button>
            {projectMenuOpen && (
              <div className="project-menu">
                <span className="menu-label">PROJECTS</span>
                {projects.map((project) => (
                  <div key={project.id} className={`project-menu-row ${resolvedScopeId === project.id ? "active" : ""}`}>
                    <button className="project-menu-select" onClick={() => changeScope(project.id)}>
                      <i style={{ background: project.color }} /><span><strong>{project.name}</strong><small>{papers.filter((paper) => paper.projectId === project.id).length} papers</small></span><b>{resolvedScopeId === project.id ? "✓" : ""}</b>
                    </button>
                    <button className="delete-project-button" onClick={() => deleteProject(project.id)} aria-label={`Delete ${project.name}`} title="Delete project">×</button>
                  </div>
                ))}
                <button className="new-project-button" onClick={() => { setProjectMenuOpen(false); setProjectModalOpen(true); }}><i>＋</i><span><strong>New project</strong><small>Organize papers by research topic</small></span></button>
              </div>
            )}
          </div>
          <label className="search-box">
            <span aria-hidden>⌕</span>
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search papers, authors, or venues" aria-label="Search papers" />
            <kbd>⌘ K</kbd>
          </label>
          <button className="add-button" onClick={openPaperModal} disabled={databaseStatus === "loading"}><span>＋</span> Add paper</button>
        </header>

        <div
          ref={workspaceRef}
          className={`workspace ${detailOpen && (activeView === "graph" || activeView === "library") ? "with-detail" : ""} ${isResizingDetail ? "is-resizing-detail" : ""}`}
          style={{ "--detail-panel-width": `${detailPanelWidth}px` } as CSSProperties}
        >
          <section className="content-pane">
            <div className="content-header">
              <div>
                <h1>{activeView === "tracker" ? "Citation tracker" : activeView === "recommendations" ? "Paper recommendations" : activeView === "graph" ? "Citation map" : "Project papers"}</h1>
                <p>{activeView === "tracker"
                  ? `Track selected ${currentProject?.name ?? "project"} papers and review new work that cites them.`
                  : activeView === "recommendations"
                  ? `References cited by ${currentProject?.name ?? "this project"}, ranked by the number of papers in this project that cite them.`
                  : activeView === "graph" ? `Explore ${currentProject?.name ?? "this project"} papers in publication order. Drag the empty canvas to pan.` : `View every paper saved in ${currentProject?.name ?? "this project"}.`}</p>
              </div>
              <div className="content-header-actions">
                <div className="map-stats">
                  <span>{activeView === "tracker"
                    ? `${visibleTrackerCandidates.length} citing papers`
                    : activeView === "recommendations" ? `${recommendations.length} recommendations` : `${scopedPapers.length} papers`}</span>
                  <i />
                  <span>{activeView === "tracker"
                    ? `${currentTrackerState.trackedPapers.length} tracked`
                    : activeView === "recommendations"
                      ? `${recommendations.filter((paper) => normalizeArxivId(paper.arxivId)).length} arXiv links`
                      : hierarchicalView && activeView === "graph"
                        ? `${displayEdges.length} hierarchy links`
                        : `${scopedEdges.length} citations`}</span>
                </div>
                {activeView === "tracker" && <button className="tracker-manage-button" onClick={openTrackerManager}>Track papers</button>}
              </div>
            </div>

            {activeView === "graph" ? (
              <div
                ref={graphViewportRef}
                className={`graph-viewport ${isPanning ? "is-panning" : ""}`}
                onPointerDown={startMapPan}
                onPointerMove={moveMapPan}
                onPointerUp={endMapPan}
                onPointerCancel={endMapPan}
                aria-label="Citation map ordered by publication date. Drag the empty canvas to pan."
              >
                <div className="graph-toolbar" aria-label="Graph controls">
                  <button onClick={() => setZoom((value) => Math.min(1.2, value + 0.1))} aria-label="Zoom in">＋</button>
                  <span>{Math.round(zoom * 100)}%</span>
                  <button onClick={() => setZoom((value) => Math.max(0.7, value - 0.1))} aria-label="Zoom out">−</button>
                  <button onClick={() => setZoom(1)} aria-label="Reset zoom">↗</button>
                  <button
                    type="button"
                    className={`hierarchy-toggle ${hierarchicalView ? "active" : ""}`}
                    onClick={() => setHierarchicalView((value) => !value)}
                    aria-pressed={hierarchicalView}
                    title="Organize citation relationships around the selected paper and show only links between adjacent levels"
                  >
                    <i aria-hidden="true">↳</i>
                    <b>Hierarchy</b>
                  </button>
                </div>
                <div className="graph-stage" style={{ transform: `scale(${zoom})`, width: graphLayout.width, height: graphLayout.height }}>
                  {displayEdges.map((edge) => <CitationEdge key={`${edge.from}-${edge.to}`} edge={edge} papers={graphPapers} selectedId={selectedId} highlightAll={hierarchicalView} />)}
                  {graphPapers.map((paper) => {
                    const isVisible = visiblePapers.some((item) => item.id === paper.id);
                    const isCitedReference = citedReferenceIds.has(paper.id);
                    const isCitingPaper = citingPaperIds.has(paper.id);
                    return (
                      <button
                        key={paper.id}
                        data-paper-id={paper.id}
                        className={`paper-node ${paper.id === selectedId ? "is-selected" : ""} ${paper.read ? "is-read" : ""} ${isCitedReference ? "is-cited-reference" : ""} ${isCitingPaper ? "is-citing-paper" : ""} ${!isVisible ? "is-hidden" : ""}`}
                        style={{ left: paper.x, top: paper.y, "--node-accent": paper.accent } as React.CSSProperties}
                        onClick={() => selectPaper(paper.id)}
                        aria-pressed={paper.id === selectedId}
                        title={paper.read ? "Read paper" : undefined}
                      >
                        <span className="node-topline"><i /> {primaryVenue(paper)}</span>
                        <strong>{paper.shortTitle}</strong>
                        <span className="node-meta">{formatPaperDate(paper)}</span>
                      </button>
                    );
                  })}
                  {!scopedPapers.length && (
                    <div className="empty-project">
                      <span>＋</span>
                      <h3>Add your first paper</h3>
                      <p>An arXiv URL is enough to fill in the paper details automatically.</p>
                      <button onClick={openPaperModal}>Add paper</button>
                    </div>
                  )}
                </div>
              </div>
            ) : activeView === "library" ? (
              <div className="library-list">
                <div className="library-labels"><span>Paper</span><span>Project</span><span>Venue</span><span>Date</span><span>Citations</span></div>
                {visiblePapers.map((paper) => (
                  <button key={paper.id} className={`library-row ${paper.id === selectedId ? "active" : ""}`} onClick={() => selectPaper(paper.id)}>
                    <span className="paper-identity"><i style={{ background: paper.accent }}>{initials(paper.title)}</i><span><strong>{paper.shortTitle}</strong><small>{paper.authors}</small></span></span>
                    <span className="project-cell"><i style={{ background: projects.find((project) => project.id === paper.projectId)?.color }} />{projects.find((project) => project.id === paper.projectId)?.name ?? "Unassigned"}</span>
                    <span className="venue-cell">{primaryVenue(paper)}</span>
                    <span>{formatPaperDate(paper)}</span>
                    <span>{paper.citations ? `${Math.round(paper.citations / 1000)}k` : "—"}</span>
                  </button>
                ))}
              </div>
            ) : activeView === "recommendations" ? (
              <div className="recommendation-list">
                {visibleRecommendations.map((recommendation, index) => {
                  const arxivId = normalizeArxivId(recommendation.arxivId);
                  const arxivUrl = arxivId ? `https://arxiv.org/abs/${arxivId}` : "";
                  const semanticScholarUrl = recommendation.semanticScholarId
                    ? `https://www.semanticscholar.org/paper/${recommendation.semanticScholarId}`
                    : "";
                  return (
                    <article className="recommendation-card" key={recommendation.semanticScholarId || recommendation.arxivId || recommendation.doi || recommendation.title}>
                      <span className="recommendation-rank">{String(index + 1).padStart(2, "0")}</span>
                      <div className="recommendation-copy">
                        <div className="recommendation-tags">
                          <span>{recommendation.citedByCount} PROJECT CITATIONS</span>
                          {arxivId && <span className="has-arxiv">arXiv {arxivId}</span>}
                        </div>
                        <h2>{recommendation.title || "Untitled paper"}</h2>
                        <p>{recommendation.citingPaperTitles.slice(0, 3).join(" · ")}{recommendation.citingPaperTitles.length > 3 ? ` + ${recommendation.citingPaperTitles.length - 3} more` : ""} cite this paper</p>
                      </div>
                      <div className="recommendation-count"><strong>{recommendation.citedByCount}</strong><span>Cited by<br />project papers</span></div>
                      <div className="recommendation-actions">
                        {arxivUrl && <a href={arxivUrl} target="_blank" rel="noreferrer">arXiv ↗</a>}
                        {!arxivUrl && semanticScholarUrl && <a href={semanticScholarUrl} target="_blank" rel="noreferrer">Semantic Scholar ↗</a>}
                        {(arxivUrl || semanticScholarUrl) && <button onClick={() => openRecommendedPaper(recommendation)}>Add to project</button>}
                      </div>
                    </article>
                  );
                })}
                {!visibleRecommendations.length && (
                  <div className="recommendation-empty">
                    <span>✦</span>
                    <h2>No recommendations yet</h2>
                    <p>{query ? "No recommended papers match your search." : "Add a paper with Semantic Scholar references to see recommendations here."}</p>
                  </div>
                )}
              </div>
            ) : (
              <div className="tracker-view">
                <div className={`tracker-statusline ${trackerStatus === "checking" || trackerStatus === "loading" ? "is-checking" : ""}`}>
                  <i />
                  <span>
                    <strong>{trackerStatus === "checking" ? "Checking Semantic Scholar…" : "Daily citation check"}</strong>
                    <small>{currentTrackerState.lastCheckedAt
                      ? `Last checked ${new Date(currentTrackerState.lastCheckedAt).toLocaleString()} · Checked when Citation Map opens, at most once every 24 hours.`
                      : "Checks automatically when Citation Map opens, at most once every 24 hours."}</small>
                  </span>
                  {currentTrackerState.lastError && <b title={currentTrackerState.lastError}>Last check was incomplete</b>}
                </div>

                <div className="tracker-list">
                  {visibleTrackerCandidates.map((candidate) => {
                    const arxivId = normalizeArxivId(candidate.arxivId);
                    const arxivUrl = arxivId ? `https://arxiv.org/abs/${arxivId}` : "";
                    const semanticScholarUrl = `https://www.semanticscholar.org/paper/${candidate.semanticScholarId}`;
                    return (
                      <article className={`tracker-card ${candidate.isNew ? "is-new" : ""}`} key={candidate.semanticScholarId}>
                        <div className="tracker-copy">
                          <div className="tracker-tags">
                            {candidate.isNew && <span className="tracker-new-tag">NEW</span>}
                            {candidate.year && <span>{candidate.year}</span>}
                            {candidate.venue && <span>{candidate.venue}</span>}
                          </div>
                          <h2>{candidate.title}</h2>
                          <p>{candidate.authors || "Authors not listed"}</p>
                          <div className="tracker-sources">
                            <b>Cites {candidate.citedTrackedPaperCount} tracked paper{candidate.citedTrackedPaperCount === 1 ? "" : "s"}</b>
                            <span>{candidate.trackedPaperTitles.join(" · ")}</span>
                          </div>
                        </div>
                        <div className="tracker-count">
                          <strong>{candidate.citedTrackedPaperCount}</strong>
                          <span>TRACKED<br />CITATIONS</span>
                        </div>
                        <div className="relevance-picker" aria-label={`${candidate.title} relevance`}>
                          <span>RELEVANCE</span>
                          <div>
                            {(["high", "medium", "low"] as TrackerRelevance[]).map((relevance) => (
                              <button
                                type="button"
                                key={relevance}
                                className={`${relevance} ${candidate.relevance === relevance ? "active" : ""}`}
                                onClick={() => void setTrackerRelevance(candidate.semanticScholarId, relevance)}
                                aria-pressed={candidate.relevance === relevance}
                              >
                                {relevance === "high" ? "High" : relevance === "medium" ? "Medium" : "Low"}
                              </button>
                            ))}
                          </div>
                        </div>
                        <div className="tracker-actions">
                          <a href={arxivUrl || semanticScholarUrl} target="_blank" rel="noreferrer">{arxivUrl ? "arXiv" : "Semantic Scholar"} ↗</a>
                          <button onClick={() => openRecommendedPaper(candidate)}>Add to project</button>
                        </div>
                      </article>
                    );
                  })}

                  {!currentTrackerState.trackedPapers.length && trackerStatus !== "loading" && (
                    <div className="recommendation-empty tracker-empty">
                      <span>◎</span>
                      <h2>Choose papers to track</h2>
                      <p>Select papers from this project. Papermap will look for new papers that cite them.</p>
                      <button onClick={openTrackerManager}>Track papers</button>
                    </div>
                  )}
                  {currentTrackerState.trackedPapers.length > 0 && !visibleTrackerCandidates.length && trackerStatus !== "loading" && (
                    <div className="recommendation-empty tracker-empty">
                      <span>✓</span>
                      <h2>{query ? "No matching citing papers" : "No citing papers found yet"}</h2>
                      <p>{query ? "Try a different search." : "Papermap will check again the next time Citation Map opens after 24 hours."}</p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>

          {(activeView === "graph" || activeView === "library") && detailOpen && selected && (
            <button
              type="button"
              className="detail-resizer"
              role="separator"
              aria-label="Resize details panel"
              aria-orientation="vertical"
              aria-controls="paper-detail-panel"
              aria-valuemin={320}
              aria-valuemax={620}
              aria-valuenow={detailPanelWidth}
              title="Drag to resize the details panel"
              onPointerDown={startDetailResize}
              onPointerMove={moveDetailResize}
              onPointerUp={endDetailResize}
              onPointerCancel={endDetailResize}
              onKeyDown={resizeDetailWithKeyboard}
            />
          )}

          {(activeView === "graph" || activeView === "library") && detailOpen && selected && (
            <aside ref={detailPanelRef} id="paper-detail-panel" className="detail-panel" aria-label="Selected paper details">
              <div className="detail-topline">
                <button
                  type="button"
                  className={`status-pill ${selected.read ? "is-read" : ""}`}
                  onClick={toggleReadStatus}
                  aria-pressed={Boolean(selected.read)}
                  title="Toggle read status"
                >
                  <i /> {selected.read ? "Read" : "Unread"}
                </button>
                <div className="detail-top-actions">
                  <button className="delete-paper" onClick={deletePaper}>Delete paper</button>
                  <button className="close-detail" onClick={() => setDetailOpen(false)} aria-label="Close details panel">×</button>
                </div>
              </div>
              <div className="venue-badge-row">
                {selected.venueConference && selected.venueYear && selected.venueRecognition ? (
                  <button
                    type="button"
                    className={`assigned-venue-badge ${/(Best|Outstanding|Distinguished|Honorable)/.test(selected.venueRecognition) ? "is-award" : /Oral/.test(selected.venueRecognition) ? "is-oral" : /(Highlight|Spotlight)/.test(selected.venueRecognition) ? "is-highlight" : ""}`}
                    onClick={openVenueEditor}
                    title="Edit venue information"
                  >
                    <strong>{selected.venueConference} {selected.venueYear}</strong>
                    <small>{selected.venueRecognition}</small>
                  </button>
                ) : (
                  <>
                    <span className="venue-badge">{selected.venue}</span>
                    <button type="button" className="add-venue-badge" onClick={openVenueEditor} title="Add venue information">
                      <b>＋</b> Venue
                    </button>
                  </>
                )}
              </div>
              <h2>{selected.title}</h2>
              <p className="authors">{selected.authors}</p>
              <div className="paper-facts">
                <span><small>Publication date</small><strong>{formatPaperDate(selected)}</strong></span>
                <span><small>Citations</small><strong>{selected.citations ? new Intl.NumberFormat("en", { notation: "compact" }).format(selected.citations) : "—"}</strong></span>
              </div>

              <label className="project-assignment">
                <span><small>PROJECT</small><strong>Project containing this paper</strong></span>
                <select value={selected.projectId} onChange={(event) => movePaper(event.target.value)} aria-label="Move paper to another project">
                  {projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
                </select>
              </label>

              <div className="publication-date-editor">
                <span><small>PUBLICATION DATE</small><strong>Graph sorting date</strong></span>
                <div>
                  <label>Year<input key={`${selected.id}-year-${selected.year}`} defaultValue={selected.year} type="number" min="1900" max="2100" onBlur={(event) => updatePublicationDate("year", event.currentTarget)} onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur(); }} /></label>
                  <b>.</b>
                  <label>Month<input key={`${selected.id}-month-${selected.month}`} defaultValue={selected.month} type="number" min="1" max="12" onBlur={(event) => updatePublicationDate("month", event.currentTarget)} onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur(); }} /></label>
                </div>
              </div>

              <section className="detail-section abstract-section">
                <div className="section-heading"><h3>Abstract</h3><button title="Copy abstract" onClick={() => { navigator.clipboard?.writeText(selected.abstract); setToast("Abstract copied"); window.setTimeout(() => setToast(""), 1800); }}>Copy</button></div>
                <p>{selected.abstract}</p>
              </section>

              <section className="detail-section link-section">
                <h3>Links</h3>
                <div className="paper-links">
                  {selectedArxivUrl && <a href={selectedArxivUrl} target="_blank" rel="noreferrer"><span>arXiv</span><small>Abstract page</small><b>↗</b></a>}
                  {selectedSemanticScholarUrl && <a href={selectedSemanticScholarUrl} target="_blank" rel="noreferrer"><span>Semantic Scholar</span><small>Paper details</small><b>↗</b></a>}
                  {selectedPdfUrl && <a href={selectedPdfUrl} target="_blank" rel="noreferrer"><span>PDF</span><small>Open paper</small><b>↗</b></a>}
                </div>
              </section>

              <PaperNoteEditor
                key={selected.id}
                paperId={selected.id}
                paperTitle={selected.title}
                initialValue={notes[selected.id] ?? ""}
                onSave={persistNote}
              />

              <section className="detail-section relationship-section">
                <h3>Connections</h3>
                {selected.citationLookupStatus === "loaded" && (
                  <div className="citation-sync is-synced"><i>✓</i><span><strong>Semantic Scholar synced</strong><small>Saved {selected.references?.length ?? 0} references · {references.length} connected in this map</small></span></div>
                )}
                {selected.citationLookupStatus === "unavailable" && (
                  <div className="citation-sync"><i>!</i><span><strong>Citation data unavailable</strong><small>The paper was saved, but Semantic Scholar citation data could not be retrieved.</small></span></div>
                )}
                <div className="connection-group">
                  <span>Papers that build on this one · {citedBy.length}</span>
                  {citedBy.slice(0, 3).map((paper) => <button key={paper.id} onClick={() => selectPaper(paper.id)}><i style={{ background: paper.accent }}>{initials(paper.title)}</i><span>{paper.shortTitle}<small>{formatPaperDate(paper)} · {primaryVenue(paper)}</small></span><b>›</b></button>)}
                  {!citedBy.length && <p>No later papers are connected in this map.</p>}
                </div>
                <div className="connection-group">
                  <span>Papers cited by this one · {references.length}</span>
                  {references.slice(0, 3).map((paper) => <button key={paper.id} onClick={() => selectPaper(paper.id)}><i style={{ background: paper.accent }}>{initials(paper.title)}</i><span>{paper.shortTitle}<small>{formatPaperDate(paper)} · {primaryVenue(paper)}</small></span><b>›</b></button>)}
                </div>
              </section>
            </aside>
          )}
        </div>
      </section>

      {(activeView === "graph" || activeView === "library") && !detailOpen && selected && <button className="reopen-detail" onClick={() => setDetailOpen(true)}>Open selected paper <span>›</span></button>}

      {modalOpen && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.currentTarget === event.target) setModalOpen(false); }}>
          <form className="paper-modal" onSubmit={addPaper}>
            <div className="modal-heading"><div><span className="eyebrow">ADD TO PROJECT</span><h2>Add a paper</h2><p>Paste an arXiv or Semantic Scholar URL to load metadata and references and connect it to papers already in your map.</p></div><button type="button" onClick={() => setModalOpen(false)} aria-label="Close">×</button></div>
            <div className="arxiv-import-box">
              <div className="arxiv-mark">LINK</div>
              <label><span>PAPER URL</span><input value={draft.arxiv} onChange={(event) => updateDraft("arxiv", event.target.value)} autoFocus placeholder="arXiv or Semantic Scholar paper URL" /></label>
              <button type="button" onClick={() => void importPaperLink(draft.arxiv)} disabled={arxivStatus === "loading"}>{arxivStatus === "loading" ? "Loading…" : "Load details"}</button>
            </div>
            {arxivMessage && <div className={`import-status ${arxivStatus} ${pendingCitationLookup?.status === "unavailable" ? "citation-unavailable" : ""}`}><i>{arxivStatus === "loaded" && pendingCitationLookup?.status !== "unavailable" ? "✓" : arxivStatus === "error" || pendingCitationLookup?.status === "unavailable" ? "!" : "·"}</i>{arxivMessage}</div>}
            <div className="form-grid">
              <label className="full-field"><span>Paper title *</span><input value={draft.title} onChange={(event) => updateDraft("title", event.target.value)} placeholder="Load it from a paper URL or enter it manually" /></label>
              <label><span>Authors</span><input value={draft.authors} onChange={(event) => updateDraft("authors", event.target.value)} placeholder="Patrick Lewis et al." /></label>
              <label><span>Project</span><select value={draft.projectId} onChange={(event) => updateDraft("projectId", event.target.value)}>{projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select></label>
              <label><span>Venue</span><input value={draft.venue} onChange={(event) => updateDraft("venue", event.target.value)} placeholder="arXiv preprint" /></label>
              <label><span>Publication year</span><input value={draft.year} onChange={(event) => updateDraft("year", event.target.value)} type="number" min="1900" max="2100" placeholder="2020" /></label>
              <label><span>Publication month</span><input value={draft.month} onChange={(event) => updateDraft("month", event.target.value)} type="number" min="1" max="12" placeholder="5" /></label>
              <label className="full-field"><span>PDF URL</span><input value={draft.pdf} onChange={(event) => updateDraft("pdf", event.target.value)} type="url" placeholder="https://arxiv.org/pdf/..." /></label>
              <label className="full-field"><span>Abstract</span><textarea value={draft.abstract} onChange={(event) => updateDraft("abstract", event.target.value)} rows={4} placeholder="The paper abstract or your own short summary" /></label>
              <label className="full-field"><span>Initial note</span><textarea value={draft.note} onChange={(event) => updateDraft("note", event.target.value)} rows={3} placeholder="Record why you are reading it and what matters." /></label>
            </div>
            <div className="modal-actions"><button type="button" onClick={() => setModalOpen(false)}>Cancel</button><button type="submit" disabled={arxivStatus === "loading"}>{arxivStatus === "loading" ? "Checking details…" : "Add to project"}</button></div>
          </form>
        </div>
      )}

      {projectModalOpen && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.currentTarget === event.target) setProjectModalOpen(false); }}>
          <form className="project-modal" onSubmit={createProject}>
            <div className="modal-heading"><div><span className="eyebrow">NEW RESEARCH SPACE</span><h2>New project</h2><p>Organize papers by research topic or reading goal.</p></div><button type="button" onClick={() => setProjectModalOpen(false)} aria-label="Close">×</button></div>
            <label><span>Project name</span><input name="projectName" required autoFocus placeholder="e.g. Retrieval-Augmented Generation" /></label>
            <div className="project-preview"><i /><span><strong>New citation map</strong><small>Connections will appear here as you add papers.</small></span></div>
            <div className="modal-actions"><button type="button" onClick={() => setProjectModalOpen(false)}>Cancel</button><button type="submit">Create project</button></div>
          </form>
        </div>
      )}

      {trackerModalOpen && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.currentTarget === event.target) setTrackerModalOpen(false); }}>
          <form className="tracker-modal" onSubmit={saveTrackerSelection}>
            <div className="modal-heading">
              <div><span className="eyebrow">CITATION TRACKER</span><h2>Choose papers to track</h2><p>Select papers from {currentProject?.name ?? "this project"}. Only papers linked to Semantic Scholar can be tracked.</p></div>
              <button type="button" onClick={() => setTrackerModalOpen(false)} aria-label="Close">×</button>
            </div>
            <div className="tracker-paper-picker">
              {scopedPapers.map((paper) => {
                const canTrack = Boolean(paper.semanticScholarId);
                const checked = trackerDraftPaperIds.includes(paper.id);
                return (
                  <label key={paper.id} className={`${checked ? "selected" : ""} ${!canTrack ? "disabled" : ""}`}>
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={!canTrack}
                      onChange={() => toggleTrackerDraftPaper(paper.id)}
                    />
                    <i style={{ background: paper.accent }}>{initials(paper.title)}</i>
                    <span><strong>{paper.shortTitle}</strong><small>{canTrack ? `${formatPaperDate(paper)} · ${primaryVenue(paper)}` : "Add this paper again from arXiv or Semantic Scholar to enable tracking"}</small></span>
                    <b>{checked ? "✓" : ""}</b>
                  </label>
                );
              })}
              {!scopedPapers.length && <p className="tracker-picker-empty">Add papers to this project before setting up citation tracking.</p>}
            </div>
            <div className="tracker-selection-summary">
              <strong>{trackerDraftPaperIds.length}</strong>
              <span>paper{trackerDraftPaperIds.length === 1 ? "" : "s"} selected</span>
            </div>
            <div className="modal-actions">
              <button type="button" onClick={() => setTrackerModalOpen(false)}>Cancel</button>
              <button type="submit" disabled={trackerStatus === "saving"}>{trackerStatus === "saving" ? "Saving & checking…" : "Save & check citations"}</button>
            </div>
          </form>
        </div>
      )}

      {venueModalOpen && selected && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.currentTarget === event.target) setVenueModalOpen(false); }}>
          <form className="venue-modal" onSubmit={saveVenue} aria-label={`${selected.title} venue information`}>
            <div className="modal-heading">
              <div><span className="eyebrow">PUBLICATION VENUE</span><h2>Venue information</h2><p>Record the conference, year, and presentation or award category.</p></div>
              <button type="button" onClick={() => setVenueModalOpen(false)} aria-label="Close">×</button>
            </div>
            <div className="venue-form-grid">
              <label>
                <span>Conference</span>
                <select value={venueDraft.conference} onChange={(event) => updateVenueConference(event.target.value as ConferenceName)} autoFocus>
                  {CONFERENCE_OPTIONS.map((option) => <option key={option.name} value={option.name}>{option.name}</option>)}
                </select>
              </label>
              <label>
                <span>Year</span>
                <select value={venueDraft.year} onChange={(event) => setVenueDraft((current) => ({ ...current, year: event.target.value }))}>
                  {VENUE_YEARS.map((year) => <option key={year} value={year}>{year}</option>)}
                </select>
              </label>
            </div>
            <fieldset className="recognition-picker">
              <legend>Presentation or award category</legend>
              <div>
                {CONFERENCE_OPTIONS.find((option) => option.name === venueDraft.conference)!.recognitions.map((recognition) => (
                  <label key={recognition} className={venueDraft.recognition === recognition ? "selected" : ""}>
                    <input
                      type="radio"
                      name="recognition"
                      value={recognition}
                      checked={venueDraft.recognition === recognition}
                      onChange={() => setVenueDraft((current) => ({ ...current, recognition }))}
                    />
                    <span><strong>{recognition}</strong><small>{RECOGNITION_DESCRIPTIONS[recognition]}</small></span>
                    <i>✓</i>
                  </label>
                ))}
              </div>
            </fieldset>
            <p className="venue-modal-note">Options reflect the common presentation and official award categories for each conference.</p>
            <div className={`modal-actions ${selected.venueConference ? "with-delete" : ""}`}>
              {selected.venueConference && <button type="button" className="remove-venue-button" onClick={removeVenue}>Remove venue information</button>}
              <button type="button" onClick={() => setVenueModalOpen(false)}>Cancel</button>
              <button type="submit">Save</button>
            </div>
          </form>
        </div>
      )}

      {toast && <div className="toast"><span>✓</span>{toast}</div>}
    </main>
  );
}
