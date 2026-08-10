import { NextRequest, NextResponse } from "next/server";
import { semanticScholarFetch, semanticScholarHeaders } from "@/lib/semantic-scholar";

type SemanticScholarExternalIds = {
  ArXiv?: string;
  DOI?: string;
};

type SemanticScholarPaper = {
  paperId?: string;
  title?: string;
  abstract?: string | null;
  authors?: Array<{ name?: string }>;
  year?: number;
  publicationDate?: string | null;
  venue?: string | null;
  citationCount?: number;
  externalIds?: SemanticScholarExternalIds | null;
  openAccessPdf?: { url?: string } | null;
  references?: Array<SemanticScholarPaper | { citedPaper?: SemanticScholarPaper | null } | null>;
};

function withoutVersion(arxivId: string) {
  return arxivId.replace(/v\d+$/i, "");
}

export async function GET(request: NextRequest) {
  const paperId = request.nextUrl.searchParams.get("paperId")?.trim() ?? "";
  if (!/^[0-9a-f]{40}$/i.test(paperId)) {
    return NextResponse.json({ error: "Enter a valid Semantic Scholar paper URL." }, { status: 400 });
  }

  const fields = [
    "paperId",
    "title",
    "abstract",
    "authors",
    "year",
    "publicationDate",
    "venue",
    "citationCount",
    "externalIds",
    "openAccessPdf",
    "references.paperId",
    "references.title",
    "references.externalIds",
  ].join(",");

  try {
    const response = await semanticScholarFetch(
      `https://api.semanticscholar.org/graph/v1/paper/${encodeURIComponent(paperId)}?fields=${encodeURIComponent(fields)}`,
      { headers: semanticScholarHeaders(), cache: "no-store", signal: AbortSignal.timeout(18_000) },
    );

    if (!response.ok) {
      const message = response.status === 404
        ? "The paper was not found on Semantic Scholar."
        : response.status === 429
          ? "Semantic Scholar rate limit reached. Please try again shortly."
          : "Could not load paper information from Semantic Scholar.";
      return NextResponse.json({ error: message }, { status: response.status === 404 ? 404 : 502 });
    }

    const data = await response.json() as SemanticScholarPaper;
    const arxivId = data.externalIds?.ArXiv ? withoutVersion(data.externalIds.ArXiv) : "";
    const publicationDate = data.publicationDate ? new Date(data.publicationDate) : null;
    const hasPublicationDate = publicationDate && !Number.isNaN(publicationDate.getTime());
    const references = (data.references ?? [])
      .map((item) => item && "citedPaper" in item ? item.citedPaper : item)
      .filter((paper): paper is SemanticScholarPaper => Boolean(paper?.paperId || paper?.externalIds?.ArXiv || paper?.externalIds?.DOI))
      .map((paper) => ({
        title: paper.title?.trim() ?? "",
        semanticScholarId: paper.paperId ?? "",
        arxivId: paper.externalIds?.ArXiv ? withoutVersion(paper.externalIds.ArXiv) : "",
        doi: paper.externalIds?.DOI?.toLowerCase() ?? "",
      }));

    return NextResponse.json({
      arxiv: arxivId ? `https://arxiv.org/abs/${arxivId}` : `https://www.semanticscholar.org/paper/${data.paperId ?? paperId}`,
      arxivId,
      pdf: data.openAccessPdf?.url || (arxivId ? `https://arxiv.org/pdf/${arxivId}` : ""),
      title: data.title?.trim() ?? "",
      authors: (data.authors ?? []).map((author) => author.name?.trim()).filter(Boolean).join(", "),
      abstract: data.abstract?.trim() ?? "",
      year: String(data.year ?? (hasPublicationDate ? publicationDate.getUTCFullYear() : "")),
      month: String(hasPublicationDate ? publicationDate.getUTCMonth() + 1 : 1),
      venue: data.venue?.trim() || "Semantic Scholar",
      citationLookup: {
        status: "loaded",
        provider: "semantic-scholar",
        semanticScholarId: data.paperId ?? paperId,
        arxivId,
        doi: data.externalIds?.DOI?.toLowerCase() ?? "",
        citationCount: data.citationCount ?? 0,
        references,
      },
    });
  } catch {
    return NextResponse.json({ error: "Could not connect to Semantic Scholar. Please try again shortly." }, { status: 502 });
  }
}
