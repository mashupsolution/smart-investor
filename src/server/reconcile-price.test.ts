// @vitest-environment node
import { describe, expect, it } from "vitest";
import { reconcilePrice } from "@/server/runner";
import { reportFixture } from "@/test/fixture";
import type { Quote } from "@/lib/analysis-types";

const quote: Quote = {
  price: 118,
  currency: "USD",
  tradeDate: "2026-08-03",
  source: "Yahoo Finance (NasdaqGS)",
  sourceUrl: "https://example.test/quote",
};

const now = new Date("2026-08-04T09:00:00Z");

describe("deterministic market price", () => {
  it("replaces a provider price that disagrees with the verified quote", () => {
    const result = reconcilePrice(structuredClone(reportFixture), quote, now);
    expect(result.report.valuation.currentPrice).toBe(118);
    expect(result.report.valuation.priceAsOf).toBe("2026-08-03");
    expect(result.priceWarning).toBe(true);
  });

  it("recalculates margin of safety against the verified price", () => {
    const result = reconcilePrice(structuredClone(reportFixture), quote, now);
    // baseValue 100 against a verified price of 118.
    expect(result.report.valuation.marginOfSafetyPercent).toBeCloseTo(-15.25, 2);
  });

  it("accepts a matching price without raising a warning", () => {
    const result = reconcilePrice(structuredClone(reportFixture), { ...quote, price: 110 }, now);
    expect(result.report.valuation.currentPrice).toBe(110);
    expect(result.priceWarning).toBe(false);
  });

  it("produces the same price for either provider", () => {
    const codexReport = structuredClone(reportFixture);
    const claudeReport = structuredClone(reportFixture);
    claudeReport.valuation.currentPrice = 132;
    claudeReport.valuation.priceAsOf = "2026-07-21";
    expect(reconcilePrice(codexReport, quote, now).report.valuation).toMatchObject({ currentPrice: 118, priceAsOf: "2026-08-03" });
    expect(reconcilePrice(claudeReport, quote, now).report.valuation).toMatchObject({ currentPrice: 118, priceAsOf: "2026-08-03" });
  });

  it("never overwrites across a currency mismatch", () => {
    const result = reconcilePrice(structuredClone(reportFixture), { ...quote, currency: "VND", price: 21700 }, now);
    expect(result.report.valuation.currentPrice).toBe(110);
    expect(result.priceWarning).toBe(true);
  });

  it("falls back to the reported price age when no quote resolved", () => {
    const fresh = structuredClone(reportFixture);
    fresh.valuation.priceAsOf = "2026-08-01";
    expect(reconcilePrice(fresh, null, now).priceWarning).toBe(false);

    const stale = structuredClone(reportFixture);
    stale.valuation.priceAsOf = "2026-07-21";
    expect(reconcilePrice(stale, null, now).priceWarning).toBe(true);

    const undated = structuredClone(reportFixture);
    undated.valuation.priceAsOf = null;
    expect(reconcilePrice(undated, null, now).priceWarning).toBe(true);
  });
});
