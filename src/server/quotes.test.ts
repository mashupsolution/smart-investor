// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchQuote } from "@/server/quotes";

function jsonResponse(body: unknown) {
  return { ok: true, json: async () => body } as unknown as Response;
}

function notFound() {
  return { ok: false, json: async () => ({}) } as unknown as Response;
}

/** Matches the shape VNDirect returns, including the pre-open row with no trades. */
const vndirectPayload = {
  data: [
    { code: "NLG", date: "2026-08-04", floor: "HOSE", close: 21.7, basicPrice: 21.7, nmVolume: 0 },
    { code: "NLG", date: "2026-08-03", floor: "HOSE", close: 21.7, basicPrice: 22.2, nmVolume: 6_985_600 },
  ],
};

const yahooPayload = {
  chart: {
    result: [
      {
        meta: {
          regularMarketPrice: 303.42,
          regularMarketTime: 1785787201,
          currency: "USD",
          exchangeTimezoneName: "America/New_York",
          fullExchangeName: "NasdaqGS",
        },
      },
    ],
  },
};

function mockFetch(handler: (url: string) => Response | Promise<Response>) {
  const spy = vi.fn(async (input: string | URL | Request) => handler(String(input)));
  vi.stubGlobal("fetch", spy);
  return spy;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("market quote resolution", () => {
  it("skips the pre-open reference row and converts thousands of VND", async () => {
    mockFetch(() => jsonResponse(vndirectPayload));
    const quote = await fetchQuote("NLG");
    expect(quote).toEqual({
      price: 21700,
      currency: "VND",
      tradeDate: "2026-08-03",
      source: "VNDirect (HOSE)",
      sourceUrl: expect.stringContaining("code:NLG"),
    });
  });

  it("tries the Vietnamese source first for three-letter tickers", async () => {
    const spy = mockFetch((url) => (url.includes("vndirect") ? jsonResponse(vndirectPayload) : jsonResponse(yahooPayload)));
    await fetchQuote("nlg");
    expect(spy.mock.calls[0]?.[0]).toContain("vndirect");
  });

  it("resolves non-Vietnamese tickers through Yahoo", async () => {
    mockFetch((url) => (url.includes("yahoo") ? jsonResponse(yahooPayload) : notFound()));
    const quote = await fetchQuote("AAPL");
    expect(quote?.price).toBe(303.42);
    expect(quote?.currency).toBe("USD");
    expect(quote?.tradeDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(quote?.source).toBe("Yahoo Finance (NasdaqGS)");
  });

  it("falls through to the second source when the first has no usable row", async () => {
    mockFetch((url) => (url.includes("vndirect") ? jsonResponse({ data: [] }) : jsonResponse(yahooPayload)));
    const quote = await fetchQuote("FPT");
    expect(quote?.currency).toBe("USD");
  });

  it("returns null instead of throwing when every source fails", async () => {
    mockFetch(() => {
      throw new Error("network down");
    });
    await expect(fetchQuote("NLG")).resolves.toBeNull();
  });

  it("returns null on a non-ok response", async () => {
    mockFetch(() => notFound());
    await expect(fetchQuote("AAPL")).resolves.toBeNull();
  });

  it("ignores malformed payloads", async () => {
    mockFetch(() => jsonResponse({ data: [{ date: "2026-08-03", close: "not a number", nmVolume: 10 }] }));
    await expect(fetchQuote("NLG")).resolves.toBeNull();
  });

  it("rejects an empty ticker without touching the network", async () => {
    const spy = mockFetch(() => jsonResponse(vndirectPayload));
    await expect(fetchQuote("  ")).resolves.toBeNull();
    expect(spy).not.toHaveBeenCalled();
  });
});
