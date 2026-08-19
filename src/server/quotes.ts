import type { Quote } from "@/lib/analysis-types";

const DEFAULT_QUOTE_TIMEOUT = 8_000;
const VNDIRECT_ENDPOINT = "https://api-finfo.vndirect.com.vn/v4/stock_prices";
const YAHOO_ENDPOINT = "https://query1.finance.yahoo.com/v8/finance/chart";

export type { Quote };

function timeoutMs() {
  return Number(process.env.QUOTE_TIMEOUT_MS) || DEFAULT_QUOTE_TIMEOUT;
}

async function fetchJson(url: string): Promise<unknown | null> {
  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(timeoutMs()),
      headers: { accept: "application/json", "user-agent": "ValueLens/1.0" },
      cache: "no-store",
    });
    if (!response.ok) return null;
    return (await response.json()) as unknown;
  } catch {
    // A quote provider that is unreachable, slow, or rate-limited must never
    // fail the analysis. The caller falls back to CLI research.
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function finiteNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/**
 * Vietnamese listings (HOSE, HNX, UPCoM). Prices arrive in thousands of VND.
 * A session that has opened but not traded is published with nmVolume 0 and
 * close equal to the reference price, so only rows with real volume count.
 */
async function fetchVndirectQuote(ticker: string): Promise<Quote | null> {
  const sourceUrl = `${VNDIRECT_ENDPOINT}?sort=date:desc&q=code:${encodeURIComponent(ticker)}&size=10`;
  const payload = await fetchJson(sourceUrl);
  if (!isRecord(payload) || !Array.isArray(payload.data)) return null;
  for (const row of payload.data) {
    if (!isRecord(row)) continue;
    const volume = finiteNumber(row.nmVolume);
    const close = finiteNumber(row.close);
    const date = typeof row.date === "string" ? row.date : null;
    if (!volume || volume <= 0 || close === null || close <= 0 || !date) continue;
    return {
      price: Math.round(close * 1000),
      currency: "VND",
      tradeDate: date,
      source: typeof row.floor === "string" ? `VNDirect (${row.floor})` : "VNDirect",
      sourceUrl,
    };
  }
  return null;
}

function tradeDateFromEpoch(seconds: number, timeZone: string | null) {
  const date = new Date(seconds * 1000);
  if (Number.isNaN(date.getTime())) return null;
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: timeZone ?? "UTC",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

async function fetchYahooQuote(ticker: string): Promise<Quote | null> {
  const sourceUrl = `${YAHOO_ENDPOINT}/${encodeURIComponent(ticker)}?range=5d&interval=1d`;
  const payload = await fetchJson(sourceUrl);
  if (!isRecord(payload) || !isRecord(payload.chart)) return null;
  const results = payload.chart.result;
  const first = Array.isArray(results) ? results[0] : null;
  if (!isRecord(first) || !isRecord(first.meta)) return null;
  const meta = first.meta;
  const price = finiteNumber(meta.regularMarketPrice);
  const time = finiteNumber(meta.regularMarketTime);
  const currency = typeof meta.currency === "string" ? meta.currency : null;
  if (price === null || price <= 0 || time === null || !currency) return null;
  const tradeDate = tradeDateFromEpoch(time, typeof meta.exchangeTimezoneName === "string" ? meta.exchangeTimezoneName : null);
  if (!tradeDate) return null;
  return {
    price,
    currency: currency.toUpperCase(),
    tradeDate,
    source: typeof meta.fullExchangeName === "string" ? `Yahoo Finance (${meta.fullExchangeName})` : "Yahoo Finance",
    sourceUrl,
  };
}

/**
 * Resolves the latest verifiable market price so both CLIs report the same
 * number. Returns null when no source can confirm a price; the caller then
 * lets the provider research it and flags the result as unverified.
 */
export async function fetchQuote(ticker: string): Promise<Quote | null> {
  const symbol = ticker.trim().toUpperCase();
  if (!symbol) return null;
  // Vietnamese tickers are three letters; anything else is tried on Yahoo first.
  const resolvers = /^[A-Z]{3}$/.test(symbol)
    ? [fetchVndirectQuote, fetchYahooQuote]
    : [fetchYahooQuote, fetchVndirectQuote];
  for (const resolve of resolvers) {
    const quote = await resolve(symbol);
    if (quote) return quote;
  }
  return null;
}
