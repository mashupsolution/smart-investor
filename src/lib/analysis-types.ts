import type { AnalysisReport, AnalysisStatus, Provider } from "@/lib/report-schema";
import type { Effort } from "@/lib/effort";
import type { Language } from "@/lib/language";

/** A market price ValueLens resolved itself, independent of the CLI. */
export interface Quote {
  price: number;
  currency: string;
  tradeDate: string;
  source: string;
  sourceUrl: string;
}

export interface AttachmentRecord {
  id: string;
  analysisId: string;
  originalName: string;
  storedPath: string;
  extractedPath: string | null;
  mimeType: string;
  size: number;
  createdAt: string;
}

export interface AnalysisEvent {
  id: number;
  analysisId: string;
  status: AnalysisStatus;
  message: string;
  createdAt: string;
}

export interface AnalysisRecord {
  id: string;
  parentAnalysisId: string | null;
  ticker: string;
  companyName: string | null;
  provider: Provider;
  providerVersion: string | null;
  model: string | null;
  promptVersion: string;
  notes: string | null;
  language: Language;
  effort: Effort;
  requestedModel: string;
  status: AnalysisStatus;
  createdAt: string;
  updatedAt: string;
  startedAt: string | null;
  completedAt: string | null;
  error: string | null;
  report: AnalysisReport | null;
  marginWarning: boolean;
  priceWarning: boolean;
  quote: Quote | null;
  attachments?: AttachmentRecord[];
}

export interface ProviderHealth {
  provider: Provider;
  available: boolean;
  executable: string | null;
  version: string | null;
  researchNote: string;
  error: string | null;
}
