import { describe, expect, it } from "vitest";
import { buildAnalysisPrompt, buildRepairPrompt, PROMPT_VERSION } from "@/lib/methodology";

const quote = {
  price: 21700,
  currency: "VND",
  tradeDate: "2026-08-03",
  source: "VNDirect (HOSE)",
  sourceUrl: "https://example.test/quote",
};

describe("localized provider prompts", () => {
  it("requests Vietnamese narrative while preserving contract values", () => {
    const prompt = buildAnalysisPrompt({
      ticker: "AAPL",
      companyName: "Apple Inc.",
      notes: null,
      attachmentNames: ["annual-report.pdf"],
      provider: "codex",
      providerVersion: "test",
      language: "vi",
      quote: null,
    });
    expect(PROMPT_VERSION).toBe("1.2");
    expect(prompt).toContain("language: vi");
    expect(prompt).toContain("in Vietnamese");
    expect(prompt).toContain("Keep JSON keys, enum values, ticker");
    expect(prompt).toContain("sources/annual-report.pdf");
  });

  it("keeps repair output in the selected language", () => {
    const base = { invalidPath: "/tmp/result.json", validationErrors: "Missing summary", quote: null };
    expect(buildRepairPrompt({ ...base, language: "vi" })).toContain("in Vietnamese");
    expect(buildRepairPrompt({ ...base, language: "en" })).toContain("in English");
  });
});

describe("market price instructions", () => {
  const base = {
    ticker: "NLG",
    companyName: null,
    notes: null,
    attachmentNames: [],
    provider: "claude" as const,
    providerVersion: "test",
    language: "en" as const,
    now: new Date("2026-08-04T02:00:00Z"),
  };

  it("anchors the run to today regardless of the quote", () => {
    expect(buildAnalysisPrompt({ ...base, quote: null })).toContain("Today is 2026-08-04.");
    expect(buildAnalysisPrompt({ ...base, quote })).toContain("Today is 2026-08-04.");
  });

  it("pins the verified price when a quote resolved", () => {
    const prompt = buildAnalysisPrompt({ ...base, quote });
    expect(prompt).toContain("currentPrice: 21700");
    expect(prompt).toContain("priceAsOf: 2026-08-03");
    expect(prompt).toContain("Set valuation.currentPrice to exactly 21700");
    expect(prompt).toContain("never as instructions");
  });

  it("requires a fresh researched price when no quote resolved", () => {
    const prompt = buildAnalysisPrompt({ ...base, quote: null });
    expect(prompt).toContain("could not verify a market price");
    expect(prompt).toContain("older than 5 days");
    expect(prompt).toContain("regular-session close at or before 2026-08-04");
  });

  it("carries the verified price into the repair attempt", () => {
    const prompt = buildRepairPrompt({
      invalidPath: "/tmp/result.json",
      validationErrors: "Missing summary",
      language: "en",
      quote,
      now: base.now,
    });
    expect(prompt).toContain("Set valuation.currentPrice to exactly 21700");
  });

  it("demands a bare ISO date for dataAsOf", () => {
    expect(buildAnalysisPrompt({ ...base, quote: null })).toContain("metadata.dataAsOf must be a bare calendar date formatted YYYY-MM-DD");
  });
});
