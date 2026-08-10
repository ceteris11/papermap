import { NextRequest, NextResponse } from "next/server";
import { initializeLibrary, readLibrary, replaceLibrary, saveDetailPanelWidth, type StoredPaper, type StoredProject } from "@/db/library";

type LibraryPayload = {
  projects?: StoredProject[];
  papers?: StoredPaper[];
  notes?: Record<string, string>;
};

export async function GET() {
  try {
    return NextResponse.json(await readLibrary());
  } catch (error) {
    return databaseError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json() as LibraryPayload;
    const payload = validateLibraryPayload(body);
    return NextResponse.json(await initializeLibrary(payload.projects, payload.papers, body.notes ?? {}));
  } catch (error) {
    return databaseError(error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json() as LibraryPayload;
    const payload = validateLibraryPayload(body);
    await replaceLibrary(payload.projects, payload.papers);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return databaseError(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json() as { detailPanelWidth?: number };
    if (!Number.isFinite(body.detailPanelWidth) || body.detailPanelWidth! < 320 || body.detailPanelWidth! > 620) {
      return NextResponse.json({ error: "Detail panel width must be between 320px and 620px." }, { status: 400 });
    }
    await saveDetailPanelWidth(body.detailPanelWidth!);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return databaseError(error);
  }
}

function validateLibraryPayload(body: LibraryPayload) {
  if (!Array.isArray(body.projects) || !Array.isArray(body.papers)) {
    throw new Error("projects and papers arrays are required.");
  }
  if (new Set(body.projects.map((project) => project.id)).size !== body.projects.length) {
    throw new Error("Duplicate project IDs are not allowed.");
  }
  if (new Set(body.papers.map((paper) => paper.id)).size !== body.papers.length) {
    throw new Error("Duplicate paper IDs are not allowed.");
  }
  return { projects: body.projects, papers: body.papers };
}

function databaseError(error: unknown) {
  console.error("Papermap database error", error);
  return NextResponse.json(
    { error: error instanceof Error ? error.message : "Local database operation failed." },
    { status: 500 },
  );
}
