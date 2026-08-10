import { NextRequest, NextResponse } from "next/server";
import { semanticScholarFetch, semanticScholarHeaders } from "@/lib/semantic-scholar";

type SemanticScholarExternalIds = {
  ArXiv?: string;
  DOI?: string;
};

type SemanticScholarPaper = {
  paperId?: string;
  title?: string;
  citationCount?: number;
  externalIds?: SemanticScholarExternalIds | null;
};

type SemanticScholarLookup = SemanticScholarPaper & {
  references?: Array<SemanticScholarPaper | { citedPaper?: SemanticScholarPaper | null } | null>;
};

function decodeXml(value: string) {
  return value
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

function tag(entry: string, name: string) {
  const match = entry.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)<\\/${name}>`, "i"));
  return match ? decodeXml(match[1]) : "";
}

function extractArxivId(rawUrl: string) {
  try {
    const url = new URL(rawUrl);
    if (!/(^|\.)arxiv\.org$/i.test(url.hostname)) return null;
    const match = url.pathname.match(/^\/(?:abs|pdf)\/(.+?)(?:\.pdf)?$/i);
    if (!match) return null;
    const id = decodeURIComponent(match[1]).replace(/\/$/, "");
    const valid = /^(?:\d{4}\.\d{4,5}|[a-z-]+(?:\.[A-Z]{2})?\/\d{7})(?:v\d+)?$/i.test(id);
    return valid ? id : null;
  } catch {
    return null;
  }
}

function withoutVersion(arxivId: string) {
  return arxivId.replace(/v\d+$/i, "");
}

function dateFromArxivId(arxivId: string) {
  const id = withoutVersion(arxivId);
  const match = id.match(/^(\d{2})(\d{2})\./) ?? id.match(/\/(\d{2})(\d{2})\d{3}$/);
  if (!match) return null;
  const shortYear = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12) return null;
  return { year: shortYear >= 91 ? 1900 + shortYear : 2000 + shortYear, month };
}

async function fetchCitationMetadata(arxivId: string) {
  const fields = [
    "paperId",
    "title",
    "externalIds",
    "citationCount",
    "references.paperId",
    "references.title",
    "references.externalIds",
  ].join(",");

  try {
    const response = await semanticScholarFetch(
      `https://api.semanticscholar.org/graph/v1/paper/ARXIV:${encodeURIComponent(withoutVersion(arxivId))}?fields=${encodeURIComponent(fields)}`,
      { headers: semanticScholarHeaders(), cache: "no-store", signal: AbortSignal.timeout(12_000) },
    );

    if (!response.ok) {
      const reason = response.status === 429
        ? "Semantic Scholar rate limit reached. Please try again shortly."
        : "Citation data is not available from Semantic Scholar yet.";
      return { status: "unavailable" as const, provider: "semantic-scholar" as const, references: [], message: reason };
    }

    const data = await response.json() as SemanticScholarLookup;
    const references = (data.references ?? [])
      .map((item) => item && "citedPaper" in item ? item.citedPaper : item)
      .filter((paper): paper is SemanticScholarPaper => Boolean(paper?.paperId || paper?.externalIds?.ArXiv || paper?.externalIds?.DOI))
      .map((paper) => ({
        title: paper.title?.trim() ?? "",
        semanticScholarId: paper.paperId ?? "",
        arxivId: paper.externalIds?.ArXiv ? withoutVersion(paper.externalIds.ArXiv) : "",
        doi: paper.externalIds?.DOI?.toLowerCase() ?? "",
      }));

    return {
      status: "loaded" as const,
      provider: "semantic-scholar" as const,
      semanticScholarId: data.paperId ?? "",
      arxivId: data.externalIds?.ArXiv ? withoutVersion(data.externalIds.ArXiv) : withoutVersion(arxivId),
      doi: data.externalIds?.DOI?.toLowerCase() ?? "",
      citationCount: data.citationCount ?? 0,
      references,
    };
  } catch {
    return {
      status: "unavailable" as const,
      provider: "semantic-scholar" as const,
      references: [],
      message: "Could not connect to Semantic Scholar, so the paper was loaded without citation data.",
    };
  }
}

export async function GET(request: NextRequest) {
  const rawUrl = request.nextUrl.searchParams.get("url") ?? "";
  const arxivId = extractArxivId(rawUrl);

  if (!arxivId) {
    return NextResponse.json({ error: "Enter a valid arXiv abstract or PDF URL." }, { status: 400 });
  }

  try {
    const response = await fetch(`https://export.arxiv.org/api/query?id_list=${encodeURIComponent(arxivId)}`, {
      headers: { "User-Agent": "Papermap prototype/0.2" },
      cache: "no-store",
    });
    if (!response.ok) throw new Error(`arXiv API returned ${response.status}`);

    const xml = await response.text();
    const entry = xml.match(/<entry>([\s\S]*?)<\/entry>/i)?.[1];
    if (!entry) {
      return NextResponse.json({ error: "The arXiv paper was not found." }, { status: 404 });
    }

    const title = tag(entry, "title");
    const abstract = tag(entry, "summary");
    const published = tag(entry, "published");
    const journalRef = tag(entry, "arxiv:journal_ref");
    const primaryCategory = entry.match(/<arxiv:primary_category[^>]*term=["']([^"']+)["']/i)?.[1] ?? "preprint";
    const authors = [...entry.matchAll(/<author>[\s\S]*?<name>([\s\S]*?)<\/name>[\s\S]*?<\/author>/gi)]
      .map((match) => decodeXml(match[1]));
    const canonicalId = tag(entry, "id").split("/abs/")[1] ?? arxivId;
    const arxivDate = dateFromArxivId(canonicalId);
    const publishedDate = published ? new Date(published) : null;
    const citationLookup = await fetchCitationMetadata(canonicalId);

    return NextResponse.json({
      arxiv: `https://arxiv.org/abs/${canonicalId}`,
      arxivId: withoutVersion(canonicalId),
      pdf: `https://arxiv.org/pdf/${canonicalId}`,
      title,
      authors: authors.join(", "),
      abstract,
      year: String(arxivDate?.year ?? publishedDate?.getUTCFullYear() ?? ""),
      month: String(arxivDate?.month ?? (publishedDate ? publishedDate.getUTCMonth() + 1 : "")),
      venue: journalRef || `arXiv · ${primaryCategory}`,
      citationLookup,
    });
  } catch {
    return NextResponse.json({ error: "Could not connect to arXiv. Please try again shortly." }, { status: 502 });
  }
}
