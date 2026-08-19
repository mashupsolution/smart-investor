import { and, desc, eq, gte, like, lte, notInArray, sql } from "drizzle-orm";
import { rm, lstat } from "node:fs/promises";
import path from "node:path";
import { db } from "@/server/db";
import { analyses, analysisEvents, attachments } from "@/server/db/schema";
import { analysisReportSchema, analysisStatusSchema, providerSchema, type AnalysisStatus } from "@/lib/report-schema";
import type { AnalysisEvent, AnalysisRecord, AttachmentRecord, Quote } from "@/lib/analysis-types";
import { effortSchema, type Effort } from "@/lib/effort";
import { resolveModel } from "@/lib/models";
import { languageSchema, type Language } from "@/lib/language";
import { RUNS_DIR, runDirectory } from "@/server/paths";

const terminalStatusValues = ["completed", "failed", "cancelled", "interrupted"];

function mapAttachment(row: typeof attachments.$inferSelect): AttachmentRecord {
  return row;
}

function parseQuote(value: string | null): Quote | null {
  if (!value) return null;
  try {
    return JSON.parse(value) as Quote;
  } catch {
    return null;
  }
}

function mapAnalysis(row: typeof analyses.$inferSelect, files?: AttachmentRecord[]): AnalysisRecord {
  return {
    id: row.id,
    parentAnalysisId: row.parentAnalysisId,
    ticker: row.ticker,
    companyName: row.companyName,
    provider: providerSchema.parse(row.provider),
    providerVersion: row.providerVersion,
    model: row.model,
    promptVersion: row.promptVersion,
    notes: row.notes,
    language: languageSchema.parse(row.language),
    effort: effortSchema.catch("deep").parse(row.effort),
    requestedModel: resolveModel(providerSchema.parse(row.provider), row.requestedModel),
    status: analysisStatusSchema.parse(row.status),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    startedAt: row.startedAt,
    completedAt: row.completedAt,
    error: row.error,
    report: row.reportJson ? analysisReportSchema.parse(JSON.parse(row.reportJson)) : null,
    marginWarning: row.marginWarning,
    priceWarning: row.priceWarning,
    quote: parseQuote(row.quoteJson),
    attachments: files,
  };
}

export async function createAnalysis(input: {
  id: string;
  ticker: string;
  companyName: string | null;
  provider: "codex" | "claude" | "gemini";
  notes: string | null;
  language: Language;
  effort: Effort;
  requestedModel: string;
  promptVersion: string;
  parentAnalysisId?: string | null;
}) {
  const now = new Date().toISOString();
  await db.insert(analyses).values({
    ...input,
    parentAnalysisId: input.parentAnalysisId ?? null,
    status: "queued",
    createdAt: now,
    updatedAt: now,
  });
  await addEvent(input.id, "queued", "Analysis queued");
  return getAnalysis(input.id);
}

export async function addAttachment(value: typeof attachments.$inferInsert) {
  await db.insert(attachments).values(value);
}

export async function getAnalysis(id: string) {
  const [row] = await db.select().from(analyses).where(eq(analyses.id, id)).limit(1);
  if (!row) return null;
  const files = await db.select().from(attachments).where(eq(attachments.analysisId, id));
  return mapAnalysis(row, files.map(mapAttachment));
}

export async function listAnalyses(filters?: {
  ticker?: string;
  provider?: string;
  status?: string;
  from?: string;
  to?: string;
  limit?: number;
}) {
  const conditions = [];
  if (filters?.ticker) conditions.push(like(analyses.ticker, `%${filters.ticker.toUpperCase()}%`));
  if (filters?.provider && providerSchema.safeParse(filters.provider).success) {
    conditions.push(eq(analyses.provider, filters.provider as "codex" | "claude" | "gemini"));
  }
  if (filters?.status && analysisStatusSchema.safeParse(filters.status).success) {
    conditions.push(eq(analyses.status, filters.status));
  }
  if (filters?.from) conditions.push(gte(analyses.createdAt, filters.from));
  if (filters?.to) conditions.push(lte(analyses.createdAt, filters.to));

  const rows = await db
    .select()
    .from(analyses)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(analyses.createdAt))
    .limit(Math.min(filters?.limit ?? 100, 200));
  return rows.map((row) => mapAnalysis(row));
}

export async function setAnalysisStatus(id: string, status: AnalysisStatus, message: string, error?: string | null) {
  const now = new Date().toISOString();
  const terminal = terminalStatusValues.includes(status);
  const result = await db
    .update(analyses)
    .set({
      status,
      updatedAt: now,
      startedAt: status === "preparing" ? now : undefined,
      completedAt: terminal ? now : undefined,
      runnerPid: terminal ? null : undefined,
      error: error === undefined ? undefined : error,
    })
    .where(and(eq(analyses.id, id), notInArray(analyses.status, terminalStatusValues)));
  if (result.changes === 1) await addEvent(id, status, message);
  return result.changes === 1;
}

export async function claimAnalysis(id: string, runnerPid: number) {
  const now = new Date().toISOString();
  const result = await db
    .update(analyses)
    .set({
      status: "preparing",
      runnerPid,
      startedAt: now,
      updatedAt: now,
      completedAt: null,
      error: null,
    })
    .where(and(eq(analyses.id, id), eq(analyses.status, "queued")));
  if (result.changes === 1) await addEvent(id, "preparing", "Preparing sources and provider");
  return result.changes === 1;
}

export async function completeAnalysis(
  id: string,
  reportJson: string,
  options: {
    providerVersion: string;
    model: string | null;
    marginWarning: boolean;
    priceWarning: boolean;
    quote: Quote | null;
    rawOutputPath: string;
  },
) {
  const now = new Date().toISOString();
  const result = await db
    .update(analyses)
    .set({
      status: "completed",
      reportJson,
      providerVersion: options.providerVersion,
      model: options.model,
      marginWarning: options.marginWarning,
      priceWarning: options.priceWarning,
      quoteJson: options.quote ? JSON.stringify(options.quote) : null,
      rawOutputPath: options.rawOutputPath,
      updatedAt: now,
      completedAt: now,
      runnerPid: null,
      error: null,
    })
    .where(and(eq(analyses.id, id), notInArray(analyses.status, terminalStatusValues)));
  if (result.changes === 1) await addEvent(id, "completed", "Analysis completed");
  return result.changes === 1;
}

export async function addEvent(analysisId: string, status: AnalysisStatus, message: string) {
  await db.insert(analysisEvents).values({
    analysisId,
    status,
    message,
    createdAt: new Date().toISOString(),
  });
}

export async function getEvents(analysisId: string, afterId = 0): Promise<AnalysisEvent[]> {
  const rows = await db
    .select()
    .from(analysisEvents)
    .where(and(eq(analysisEvents.analysisId, analysisId), sql`${analysisEvents.id} > ${afterId}`))
    .orderBy(analysisEvents.id);
  return rows.map((row) => ({
    id: row.id,
    analysisId: row.analysisId,
    status: analysisStatusSchema.parse(row.status),
    message: row.message,
    createdAt: row.createdAt,
  }));
}

export async function deleteAnalysis(id: string) {
  const record = await getAnalysis(id);
  if (!record) return false;
  if (!["completed", "failed", "cancelled", "interrupted"].includes(record.status)) {
    throw new Error("Cancel the active analysis before deleting it");
  }
  const target = runDirectory(id);
  if (!target.startsWith(`${RUNS_DIR}${path.sep}`)) throw new Error("Unsafe deletion target");
  try {
    const stat = await lstat(target);
    if (stat.isSymbolicLink()) throw new Error("Refusing to delete a linked run directory");
    if (!stat.isDirectory()) throw new Error("Run storage target is not a directory");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
  await db.delete(analyses).where(eq(analyses.id, id));
  await rm(target, { recursive: true, force: true });
  return true;
}
