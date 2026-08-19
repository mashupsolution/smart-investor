import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { PROMPT_VERSION } from "@/lib/methodology";
import { DEFAULT_EFFORT, effortSchema } from "@/lib/effort";
import { modelSelectionSchema, PROVIDER_DEFAULT_MODEL, resolveModel } from "@/lib/models";
import { languageSchema } from "@/lib/language";
import { providerSchema } from "@/lib/report-schema";
import { saveAttachments, validateFiles } from "@/server/attachments";
import { createAnalysis, listAnalyses, setAnalysisStatus } from "@/server/repository";
import { runAnalysis } from "@/server/runner";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const inputSchema = z.object({
  ticker: z.string().trim().min(1).max(20).regex(/^[A-Za-z0-9.^-]+$/, "Use a valid ticker"),
  companyName: z.string().trim().max(160).nullable(),
  provider: providerSchema,
  language: languageSchema.default("en"),
  effort: effortSchema.default(DEFAULT_EFFORT),
  model: modelSelectionSchema,
  notes: z.string().trim().max(10_000).nullable(),
});

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const records = await listAnalyses({
    ticker: params.get("ticker") || undefined,
    provider: params.get("provider") || undefined,
    status: params.get("status") || undefined,
    from: params.get("from") || undefined,
    to: params.get("to") || undefined,
    limit: Number(params.get("limit")) || 100,
  });
  return NextResponse.json({ analyses: records }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  try {
    const form = await request.formData();
    const files = form.getAll("attachments").filter((item): item is File => item instanceof File && item.size > 0);
    validateFiles(files);
    const parsed = inputSchema.parse({
      ticker: form.get("ticker"),
      companyName: form.get("companyName") || null,
      provider: form.get("provider"),
      language: form.get("language") || "en",
      effort: form.get("effort") || DEFAULT_EFFORT,
      model: form.get("model") || PROVIDER_DEFAULT_MODEL,
      notes: form.get("notes") || null,
    });
    const id = randomUUID();
    await createAnalysis({
      id,
      ticker: parsed.ticker.toUpperCase(),
      companyName: parsed.companyName || null,
      provider: parsed.provider,
      language: parsed.language,
      effort: parsed.effort,
      requestedModel: resolveModel(parsed.provider, parsed.model),
      notes: parsed.notes || null,
      promptVersion: PROMPT_VERSION,
    });
    try {
      await saveAttachments(id, files);
    } catch (error) {
      await setAnalysisStatus(id, "failed", "Attachment processing failed", error instanceof Error ? error.message : "Could not process attachments");
      throw error;
    }
    const started = await runAnalysis(id);
    if (!started) {
      await setAnalysisStatus(id, "failed", "Analysis could not start", "Analysis could not be claimed by the local runner");
      return NextResponse.json({ error: "Analysis could not be claimed by the local runner" }, { status: 500 });
    }
    return NextResponse.json({ id }, { status: 202 });
  } catch (error) {
    const message = error instanceof z.ZodError
      ? error.issues.map((issue) => issue.message).join("; ")
      : error instanceof Error
        ? error.message
        : "Could not create analysis";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
