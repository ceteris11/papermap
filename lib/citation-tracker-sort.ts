export type CitationTrackerSortItem = {
  relevance: "high" | "medium" | "low" | null;
  citedTrackedPaperCount: number;
  firstSeenAt: string;
  title: string;
};

export function compareCitationTrackerCandidates(a: CitationTrackerSortItem, b: CitationTrackerSortItem) {
  const relevanceOrder = { unrated: 0, high: 1, medium: 2, low: 3 } as const;
  return relevanceOrder[a.relevance ?? "unrated"] - relevanceOrder[b.relevance ?? "unrated"]
    || b.citedTrackedPaperCount - a.citedTrackedPaperCount
    || b.firstSeenAt.localeCompare(a.firstSeenAt)
    || a.title.localeCompare(b.title);
}
