import { describe, expect, it } from "vitest";
import { analysisReportSchema, assertReportMetadata, calculatedMarginOfSafety, marginDisagreement, priceDisagreement, priceStalenessDays, reportJsonSchema } from "@/lib/report-schema";
import { reportFixture } from "@/test/fixture";

describe("analysis report contract", () => {
  it("accepts a complete source-backed report", () => {
    expect(analysisReportSchema.parse(reportFixture).company.ticker).toBe("EXM");
  });

  it("rejects unknown source references", () => {
    const invalid = structuredClone(reportFixture);
    invalid.strengths[0].sourceIds = ["missing"];
    expect(analysisReportSchema.safeParse(invalid).success).toBe(false);
  });

  it("rejects more than three principal risks", () => {
    const invalid = structuredClone(reportFixture);
    invalid.risks = Array.from({ length: 4 }, (_, index) => ({ ...invalid.risks[0], title: `Risk ${index}` }));
    expect(analysisReportSchema.safeParse(invalid).success).toBe(false);
  });

  it("calculates margin of safety independently", () => {
    expect(calculatedMarginOfSafety(reportFixture)).toBeCloseTo(-9.0909, 3);
    expect(marginDisagreement(reportFixture)).toBe(false);
    const inconsistent = structuredClone(reportFixture);
    inconsistent.valuation.marginOfSafetyPercent = 20;
    expect(marginDisagreement(inconsistent)).toBe(true);
  });

  it("generates a provider-compatible JSON schema", () => {
    const schema = reportJsonSchema();
    expect(schema).toMatchObject({ type: "object" });
    const serialized = JSON.stringify(schema);
    expect(serialized).toContain("circleOfCompetence");
    expect(serialized).not.toContain('"format":"uri"');
  });

  it("retains strict URL validation after removing provider schema annotations", () => {
    const invalid = structuredClone(reportFixture);
    invalid.sources[0].url = "not a URL";
    expect(analysisReportSchema.safeParse(invalid).success).toBe(false);
  });

  it("defaults legacy reports to English and rejects unsupported languages", () => {
    const legacy = structuredClone(reportFixture) as Record<string, unknown> & { metadata: Record<string, unknown> };
    delete legacy.metadata.language;
    expect(analysisReportSchema.parse(legacy).metadata.language).toBe("en");
    legacy.metadata.language = "fr";
    expect(analysisReportSchema.safeParse(legacy).success).toBe(false);
  });

  it("loads reports stored before priceAsOf existed", () => {
    const legacy = structuredClone(reportFixture) as Record<string, unknown> & { valuation: Record<string, unknown> };
    delete legacy.valuation.priceAsOf;
    expect(analysisReportSchema.parse(legacy).valuation.priceAsOf).toBeNull();
  });

  it("measures how old the reported price is", () => {
    const report = structuredClone(reportFixture);
    report.valuation.priceAsOf = "2026-07-31";
    expect(priceStalenessDays(report, new Date("2026-08-04T09:00:00Z"))).toBe(4);
    expect(priceStalenessDays(report, new Date("2026-07-31T23:59:00Z"))).toBe(0);
    report.valuation.priceAsOf = null;
    expect(priceStalenessDays(report, new Date("2026-08-04T09:00:00Z"))).toBeNull();
    report.valuation.priceAsOf = "not a date";
    expect(priceStalenessDays(report, new Date("2026-08-04T09:00:00Z"))).toBeNull();
  });

  it("flags a reported price that differs from the verified quote", () => {
    const report = structuredClone(reportFixture);
    expect(priceDisagreement(report, { price: 110 })).toBe(false);
    expect(priceDisagreement(report, { price: 110.05 })).toBe(false);
    expect(priceDisagreement(report, { price: 118 })).toBe(true);
    report.valuation.currentPrice = null;
    expect(priceDisagreement(report, { price: 110 })).toBe(true);
  });

  it("rejects provider or language metadata that does not match the run", () => {
    expect(() => assertReportMetadata(reportFixture, { provider: "codex", language: "en" })).not.toThrow();
    expect(() => assertReportMetadata(reportFixture, { provider: "codex", language: "vi" })).toThrow(/Language metadata/);
    expect(() => assertReportMetadata(reportFixture, { provider: "claude", language: "en" })).toThrow(/Provider metadata/);
    expect(() => assertReportMetadata(reportFixture, { provider: "gemini", language: "en" })).toThrow(/Provider metadata/);
  });
});
