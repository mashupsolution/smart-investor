import type { AnalysisReport } from "@/lib/report-schema";

const assessment = (level: "strong" | "moderate", rationale: string, score: number | null = null) => ({
  level,
  score,
  rationale,
  sourceIds: ["src-1"],
});

export const reportFixture: AnalysisReport = {
  schemaVersion: "1.0",
  metadata: {
    provider: "codex",
    cliVersion: "codex-cli test",
    model: null,
    promptVersion: "1.0",
    language: "en",
    createdAt: "2026-08-03T00:00:00.000Z",
    dataAsOf: "2026-07-31",
  },
  company: { name: "Example Holdings", ticker: "EXM", exchange: "NYSE", sector: "Industrials", currency: "USD" },
  conclusion: { decision: "WATCH", summary: "A durable business without a sufficient margin of safety.", confidence: assessment("moderate", "The public evidence is useful but valuation remains sensitive.") },
  circleOfCompetence: { status: "in_circle", confidence: "high", explanation: "The operating model and primary drivers are understandable.", sourceIds: ["src-1"] },
  business: {
    quality: assessment("strong", "Returns on capital and customer retention are durable.", 86),
    moat: { overall: assessment("strong", "Switching costs support recurring demand.", 82), trend: "stable", components: [{ type: "switching_costs", assessment: assessment("strong", "Retention remains high.") }] },
    management: assessment("moderate", "Capital allocation has been generally rational."),
    financialStrength: assessment("strong", "Cash generation supports reinvestment."),
  },
  financialSnapshot: { period: "FY2025", metrics: [{ label: "ROIC", value: 24.5, unit: "%", period: "FY2025", sourceIds: ["src-1"] }] },
  valuation: { method: "Discounted owner earnings", assumptions: ["Mid-single-digit normalized growth"], bearValue: 80, baseValue: 100, bullValue: 125, currentPrice: 110, priceAsOf: "2026-07-31", preferredEntryPrice: 85, marginOfSafetyPercent: -9.1, currency: "USD", sourceIds: ["src-1"] },
  strengths: [{ title: "Recurring demand", explanation: "Customers renew at attractive rates.", sourceIds: ["src-1"] }],
  risks: [{ title: "Valuation", severity: "high", explanation: "The market price discounts optimistic growth.", sourceIds: ["src-1"] }],
  assumptions: [
    { statement: "Retention remains stable", confidence: "high", sourceIds: ["src-1"] },
    { statement: "Margins remain near normalized levels", confidence: "medium", sourceIds: ["src-1"] },
    { statement: "Reinvestment opportunities persist", confidence: "medium", sourceIds: ["src-1"] },
  ],
  monitoringIndicators: [{ indicator: "Customer retention", cadence: "Quarterly", warningSignal: "Material year-over-year decline", sourceIds: ["src-1"] }],
  sellTriggers: ["The durable retention thesis is disproven"],
  fullThesis: "Example Holdings is understandable and financially sound, but the current quotation does not provide the required discount to estimated value.",
  sources: [{ id: "src-1", title: "Example annual report", kind: "web", url: "https://example.com/annual-report", attachmentName: null, publishedAt: "2026-02-15", accessedAt: "2026-08-03" }],
};
