import { NextRequest, NextResponse } from "next/server";
import { deleteAnalysis, getAnalysis } from "@/server/repository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const record = await getAnalysis(id);
  if (!record) return NextResponse.json({ error: "Analysis not found" }, { status: 404 });
  return NextResponse.json({ analysis: record }, { headers: { "Cache-Control": "no-store" } });
}

export async function DELETE(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  try {
    const deleted = await deleteAnalysis(id);
    if (!deleted) return NextResponse.json({ error: "Analysis not found" }, { status: 404 });
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not delete analysis" }, { status: 409 });
  }
}
