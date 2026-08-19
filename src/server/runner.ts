import path from "node:path";
import { writeFile } from "node:fs/promises";
import {
  analysisReportSchema,
  assertReportMetadata,
  calculatedMarginOfSafety,
  marginDisagreement,
  priceDisagreement,
  priceStalenessDays,
  terminalStatuses,
  type AnalysisReport,
  type AnalysisStatus,
} from "@/lib/report-schema";
import { buildAnalysisPrompt, buildRepairPrompt, MAX_PRICE_AGE_DAYS } from "@/lib/methodology";
import type { Quote } from "@/lib/analysis-types";
import { claimAnalysis, completeAnalysis, getAnalysis, setAnalysisStatus } from "@/server/repository";
import { providerHealth, runProvider } from "@/server/providers";
import { fetchQuote } from "@/server/quotes";
import { runDirectory } from "@/server/paths";

declare global {
  var __valuelensRunning: Set<string> | undefined;
}

const running = globalThis.__valuelensRunning ?? new Set<string>();
globalThis.__valuelensRunning = running;

async function stage(id: string, status: AnalysisStatus, message: string) {
  const current = await getAnalysis(id);
  if (!current || terminalStatuses.includes(current.status)) return;
  if (current.status === status) return;
  await setAnalysisStatus(id, status, message);
}

/**
 * Makes the market price deterministic so both CLIs report the same number.
 * The verified quote wins over whatever the provider researched; when no quote
 * could be resolved the reported price is judged on its own stated age.
 */
export function reconcilePrice(report: AnalysisReport, quote: Quote | null, now: Date = new Date()) {
  if (!quote) {
    const age = priceStalenessDays(report, now);
    return { report, priceWarning: age === null || age > MAX_PRICE_AGE_DAYS };
  }
  // A different currency means the provider priced a different listing, so
  // overwriting the number would silently mix currencies.
  if (quote.currency !== report.valuation.currency) {
    return { report, priceWarning: true };
  }
  const priceWarning = priceDisagreement(report, quote);
  const repriced: AnalysisReport = {
    ...report,
    valuation: { ...report.valuation, currentPrice: quote.price, priceAsOf: quote.tradeDate },
  };
  // The provider computed its margin against its own price, so recompute it
  // against the verified one rather than leaving the two inconsistent.
  const margin = calculatedMarginOfSafety(repriced);
  if (margin !== null) repriced.valuation.marginOfSafetyPercent = Number(margin.toFixed(2));
  return { report: repriced, priceWarning };
}

async function executeAnalysis(id: string) {
  running.add(id);
  try {
    const analysis = await getAnalysis(id);
    if (!analysis) throw new Error("Analysis no longer exists");
    const health = await providerHealth(analysis.provider);
    if (!health.available || !health.version) throw new Error(health.error ?? `${analysis.provider} is unavailable`);

    const quote = await fetchQuote(analysis.ticker);
    const attachmentNames =
      analysis.attachments?.map((file) => path.basename(file.extractedPath ?? file.storedPath)) ?? [];
    const prompt = buildAnalysisPrompt({
      ticker: analysis.ticker,
      companyName: analysis.companyName,
      notes: analysis.notes,
      attachmentNames,
      provider: analysis.provider,
      providerVersion: health.version,
      language: analysis.language,
      quote,
    });
    await stage(id, "analyzing", "Starting investment analysis");

    let result = await runProvider({
      analysisId: id,
      provider: analysis.provider,
      prompt,
      attempt: 1,
      effort: analysis.effort,
      model: analysis.requestedModel,
      onStage: (status, message) => stage(id, status, message),
    });
    await stage(id, "validating", "Validating evidence and report structure");

    let parsed: unknown;
    try {
      parsed = JSON.parse(result.output);
    } catch {
      parsed = null;
    }
    let validated = analysisReportSchema.safeParse(parsed);
    if (!validated.success) {
      const invalidPath = path.join(runDirectory(id), "attempt-1", "invalid-result.json");
      await writeFile(invalidPath, result.output);
      result = await runProvider({
        analysisId: id,
        provider: analysis.provider,
        prompt: buildRepairPrompt({
          invalidPath,
          validationErrors: validated.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("\n"),
          language: analysis.language,
          quote,
        }),
        attempt: 2,
        effort: analysis.effort,
        model: analysis.requestedModel,
        onStage: (status, message) => stage(id, status, message),
      });
      try {
        parsed = JSON.parse(result.output);
      } catch {
        parsed = null;
      }
      validated = analysisReportSchema.safeParse(parsed);
    }
    if (!validated.success) {
      throw new Error(`Report validation failed after one repair attempt: ${validated.error.issues.slice(0, 8).map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ")}`);
    }
    assertReportMetadata(validated.data, { provider: analysis.provider, language: analysis.language });
    const reconciled = reconcilePrice(validated.data, quote);
    await completeAnalysis(id, JSON.stringify(reconciled.report), {
      providerVersion: health.version,
      model: result.model,
      // Recomputed after reconciliation so the banner reflects the final price.
      marginWarning: marginDisagreement(reconciled.report),
      priceWarning: reconciled.priceWarning,
      quote,
      rawOutputPath: result.rawOutputPath,
    });
  } catch (error) {
    const current = await getAnalysis(id);
    if (current && !terminalStatuses.includes(current.status)) {
      await setAnalysisStatus(id, "failed", "Analysis failed", error instanceof Error ? error.message : "Unknown analysis failure");
    }
  } finally {
    running.delete(id);
  }
}

export async function runAnalysis(id: string) {
  if (running.has(id)) return false;
  const claimed = await claimAnalysis(id, process.pid);
  if (!claimed) return false;
  void executeAnalysis(id);
  return true;
}
