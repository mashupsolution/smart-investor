import { NextRequest, NextResponse } from "next/server";
import { terminalStatuses } from "@/lib/report-schema";
import { cancelProviderRun } from "@/server/providers";
import { getAnalysis, setAnalysisStatus } from "@/server/repository";

export const runtime = "nodejs";

export async function POST(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const record = await getAnalysis(id);
  if (!record) return NextResponse.json({ error: "Analysis not found" }, { status: 404 });
  if (terminalStatuses.includes(record.status)) return NextResponse.json({ error: "Analysis is not running" }, { status: 409 });
  cancelProviderRun(id);
  await setAnalysisStatus(id, "cancelled", "Analysis cancelled by user");
  return NextResponse.json({ status: "cancelled" });
}
