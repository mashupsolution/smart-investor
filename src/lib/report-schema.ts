import { z } from "zod";
import { languageSchema } from "@/lib/language";
import type { Language } from "@/lib/language";

export const providerSchema = z.enum(["codex", "claude", "gemini"]);
export type Provider = z.infer<typeof providerSchema>;

export const analysisStatusSchema = z.enum([
  "queued",
  "preparing",
  "researching",
  "analyzing",
  "validating",
  "completed",
  "failed",
  "cancelled",
  "interrupted",
]);
export type AnalysisStatus = z.infer<typeof analysisStatusSchema>;

export const terminalStatuses: AnalysisStatus[] = [
  "completed",
  "failed",
  "cancelled",
  "interrupted",
];

const sourceIdList = z.array(z.string().min(1)).default([]);

export const assessmentSchema = z.object({
  level: z.enum([
    "exceptional",
    "strong",
    "moderate",
    "weak",
    "very_weak",
    "high",
    "medium",
    "low",
    "insufficient_data",
  ]),
  score: z.number().min(0).max(100).nullable().default(null),
  rationale: z.string().min(1),
  sourceIds: sourceIdList,
});

export const financialValueSchema = z.object({
  label: z.string().min(1),
  value: z.number().nullable(),
  unit: z.string().min(1),
  period: z.string().min(1),
  sourceIds: sourceIdList,
});

export const sourceSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  kind: z.enum(["web", "attachment"]),
  url: z.string().url().nullable().default(null),
  attachmentName: z.string().nullable().default(null),
  publishedAt: z.string().nullable().default(null),
  accessedAt: z.string().min(1),
});

export const analysisReportSchema = z
  .object({
    schemaVersion: z.literal("1.0"),
    metadata: z.object({
      provider: providerSchema,
      cliVersion: z.string().min(1),
      model: z.string().nullable().default(null),
      promptVersion: z.enum(["1.0", "1.1"]),
      language: languageSchema.default("en"),
      createdAt: z.string().min(1),
      dataAsOf: z.string().min(1),
    }),
    company: z.object({
      name: z.string().min(1),
      ticker: z.string().min(1).max(20),
      exchange: z.string().nullable().default(null),
      sector: z.string().nullable().default(null),
      currency: z.string().length(3),
    }),
    conclusion: z.object({
      decision: z.enum([
        "BUY",
        "WATCH",
        "HOLD",
        "AVOID",
        "SELL",
        "INSUFFICIENT_DATA",
      ]),
      summary: z.string().min(1),
      confidence: assessmentSchema,
    }),
    circleOfCompetence: z.object({
      status: z.enum(["in_circle", "boundary", "outside", "insufficient_data"]),
      confidence: z.enum(["high", "medium", "low"]),
      explanation: z.string().min(1),
      sourceIds: sourceIdList,
    }),
    business: z.object({
      quality: assessmentSchema,
      moat: z.object({
        overall: assessmentSchema,
        trend: z.enum(["improving", "stable", "eroding", "insufficient_data"]),
        components: z.array(
          z.object({
            type: z.string().min(1),
            assessment: assessmentSchema,
          }),
        ),
      }),
      management: assessmentSchema,
      financialStrength: assessmentSchema,
    }),
    financialSnapshot: z.object({
      period: z.string().min(1),
      metrics: z.array(financialValueSchema),
    }),
    valuation: z.object({
      method: z.string().min(1),
      assumptions: z.array(z.string().min(1)),
      bearValue: z.number().nullable(),
      baseValue: z.number().nullable(),
      bullValue: z.number().nullable(),
      currentPrice: z.number().nullable(),
      // Defaulted rather than required: reports stored before this field existed
      // are re-parsed on every read and must keep loading.
      priceAsOf: z.string().nullable().default(null),
      preferredEntryPrice: z.number().nullable(),
      marginOfSafetyPercent: z.number().nullable(),
      currency: z.string().length(3),
      sourceIds: sourceIdList,
    }),
    strengths: z
      .array(
        z.object({
          title: z.string().min(1),
          explanation: z.string().min(1),
          sourceIds: sourceIdList,
        }),
      )
      .min(1),
    risks: z
      .array(
        z.object({
          title: z.string().min(1),
          severity: z.enum(["high", "medium", "low"]),
          explanation: z.string().min(1),
          sourceIds: sourceIdList,
        }),
      )
      .min(1)
      .max(3),
    assumptions: z
      .array(
        z.object({
          statement: z.string().min(1),
          confidence: z.enum(["high", "medium", "low"]),
          sourceIds: sourceIdList,
        }),
      )
      .min(3)
      .max(5),
    monitoringIndicators: z.array(
      z.object({
        indicator: z.string().min(1),
        cadence: z.string().min(1),
        warningSignal: z.string().min(1),
        sourceIds: sourceIdList,
      }),
    ),
    sellTriggers: z.array(z.string().min(1)),
    fullThesis: z.string().min(1),
    sources: z.array(sourceSchema),
  })
  .superRefine((report, ctx) => {
    const known = new Set(report.sources.map((source) => source.id));
    const groups: string[][] = [
      report.conclusion.confidence.sourceIds,
      report.circleOfCompetence.sourceIds,
      report.business.quality.sourceIds,
      report.business.moat.overall.sourceIds,
      report.business.management.sourceIds,
      report.business.financialStrength.sourceIds,
      report.valuation.sourceIds,
      ...report.financialSnapshot.metrics.map((metric) => metric.sourceIds),
      ...report.strengths.map((item) => item.sourceIds),
      ...report.risks.map((item) => item.sourceIds),
      ...report.assumptions.map((item) => item.sourceIds),
      ...report.monitoringIndicators.map((item) => item.sourceIds),
    ];
    for (const id of groups.flat()) {
      if (!known.has(id)) {
        ctx.addIssue({
          code: "custom",
          message: `Unknown source reference: ${id}`,
          path: ["sources"],
        });
      }
    }
  });

export type AnalysisReport = z.infer<typeof analysisReportSchema>;

function stripUnsupportedSchemaAnnotations(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stripUnsupportedSchemaAnnotations);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value).flatMap(([key, child]) =>
      key === "format" ? [] : [[key, stripUnsupportedSchemaAnnotations(child)]],
    ),
  );
}

export function reportJsonSchema() {
  const schema = z.toJSONSchema(analysisReportSchema, {
    target: "draft-7",
    unrepresentable: "any",
  });
  // Codex structured output accepts a strict JSON Schema subset and rejects
  // annotations such as format: "uri". Zod remains the final validator.
  return stripUnsupportedSchemaAnnotations(schema) as Record<string, unknown>;
}

export function calculatedMarginOfSafety(report: AnalysisReport) {
  const { baseValue, currentPrice } = report.valuation;
  if (baseValue === null || currentPrice === null || currentPrice === 0) return null;
  return ((baseValue - currentPrice) / currentPrice) * 100;
}

export function marginDisagreement(report: AnalysisReport) {
  const calculated = calculatedMarginOfSafety(report);
  const supplied = report.valuation.marginOfSafetyPercent;
  if (calculated === null || supplied === null) return false;
  return Math.abs(calculated - supplied) > 1;
}

/**
 * Age in days of the price the report claims, or null when the report does not
 * state a usable trade date.
 */
export function priceStalenessDays(report: AnalysisReport, now: Date = new Date()) {
  const priceAsOf = report.valuation.priceAsOf;
  if (report.valuation.currentPrice === null || !priceAsOf) return null;
  const traded = new Date(`${priceAsOf.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(traded.getTime())) return null;
  const today = new Date(`${now.toISOString().slice(0, 10)}T00:00:00Z`);
  return Math.round((today.getTime() - traded.getTime()) / 86_400_000);
}

/** True when the provider reported a price that differs from the verified quote. */
export function priceDisagreement(report: AnalysisReport, quote: { price: number }) {
  const reported = report.valuation.currentPrice;
  if (reported === null || quote.price === 0) return true;
  return Math.abs(reported - quote.price) / quote.price > 0.001;
}

export function assertReportMetadata(report: AnalysisReport, expected: { provider: Provider; language: Language }) {
  if (report.metadata.provider !== expected.provider) {
    throw new Error("Provider metadata in the report does not match the selected CLI");
  }
  if (report.metadata.language !== expected.language) {
    throw new Error("Language metadata in the report does not match the selected target language");
  }
}
