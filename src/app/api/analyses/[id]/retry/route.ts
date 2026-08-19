import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { terminalStatuses } from "@/lib/report-schema";
import { PROMPT_VERSION } from "@/lib/methodology";
import { copyAttachmentsForRetry } from "@/server/attachments";
import { createAnalysis, getAnalysis, setAnalysisStatus } from "@/server/repository";
import { runAnalysis } from "@/server/runner";

export const runtime = "nodejs";

export async function POST(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const original = await getAnalysis(id);
  if (!original) return NextResponse.json({ error: "Analysis not found" }, { status: 404 });
  if (!terminalStatuses.includes(original.status)) return NextResponse.json({ error: "Active analysis cannot be retried" }, { status: 409 });
  const retryId = randomUUID();
  await createAnalysis({
    id: retryId,
    parentAnalysisId: id,
    ticker: original.ticker,
    companyName: original.companyName,
    provider: original.provider,
    language: original.language,
    effort: original.effort,
    requestedModel: original.requestedModel,
    notes: original.notes,
    promptVersion: PROMPT_VERSION,
  });
  try {
    await copyAttachmentsForRetry(retryId, original.attachments ?? []);
  } catch (error) {
    await setAnalysisStatus(retryId, "failed", "Could not copy source files", error instanceof Error ? error.message : "Retry setup failed");
    return NextResponse.json({ error: "Could not copy source files for retry" }, { status: 500 });
  }
  const started = await runAnalysis(retryId);
  if (!started) {
    await setAnalysisStatus(retryId, "failed", "Retry could not start", "Analysis could not be claimed by the local runner");
    return NextResponse.json({ error: "Could not start the retry" }, { status: 500 });
  }
  return NextResponse.json({ id: retryId }, { status: 202 });
}
