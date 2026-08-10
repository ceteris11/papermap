import { NextRequest, NextResponse } from "next/server";
import { saveNote } from "@/db/library";

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json() as { paperId?: string; content?: string };
    if (!body.paperId || typeof body.content !== "string") {
      return NextResponse.json({ error: "paperId and content are required." }, { status: 400 });
    }
    await saveNote(body.paperId, body.content);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Papermap note database error", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to save the note." },
      { status: 500 },
    );
  }
}
