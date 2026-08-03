import { NextRequest, NextResponse } from "next/server";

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

export async function GET(request: NextRequest) {
  const rawUrl = request.nextUrl.searchParams.get("url") ?? "";
  const arxivId = extractArxivId(rawUrl);

  if (!arxivId) {
    return NextResponse.json({ error: "올바른 arXiv abstract 또는 PDF 주소를 입력해주세요." }, { status: 400 });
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
      return NextResponse.json({ error: "해당 arXiv 논문을 찾지 못했습니다." }, { status: 404 });
    }

    const title = tag(entry, "title");
    const abstract = tag(entry, "summary");
    const published = tag(entry, "published");
    const journalRef = tag(entry, "arxiv:journal_ref");
    const primaryCategory = entry.match(/<arxiv:primary_category[^>]*term=["']([^"']+)["']/i)?.[1] ?? "preprint";
    const authors = [...entry.matchAll(/<author>[\s\S]*?<name>([\s\S]*?)<\/name>[\s\S]*?<\/author>/gi)]
      .map((match) => decodeXml(match[1]));
    const canonicalId = tag(entry, "id").split("/abs/")[1] ?? arxivId;

    return NextResponse.json({
      arxiv: `https://arxiv.org/abs/${canonicalId}`,
      pdf: `https://arxiv.org/pdf/${canonicalId}`,
      title,
      authors: authors.join(", "),
      abstract,
      year: published ? String(new Date(published).getUTCFullYear()) : "",
      venue: journalRef || `arXiv · ${primaryCategory}`,
    });
  } catch {
    return NextResponse.json({ error: "지금은 arXiv와 연결할 수 없습니다. 잠시 후 다시 시도해주세요." }, { status: 502 });
  }
}
