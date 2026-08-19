import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import type { Effort } from "@/lib/effort";
import type { Language } from "@/lib/language";

export const analyses = sqliteTable("analyses", {
  id: text("id").primaryKey(),
  parentAnalysisId: text("parent_analysis_id"),
  ticker: text("ticker").notNull(),
  companyName: text("company_name"),
  provider: text("provider", { enum: ["codex", "claude", "gemini"] }).notNull(),
  providerVersion: text("provider_version"),
  model: text("model"),
  promptVersion: text("prompt_version").notNull(),
  notes: text("notes"),
  language: text("language").$type<Language>().notNull().default("en"),
  effort: text("effort").$type<Effort>().notNull().default("deep"),
  requestedModel: text("requested_model").notNull().default("default"),
  status: text("status").notNull(),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
  startedAt: text("started_at"),
  completedAt: text("completed_at"),
  runnerPid: integer("runner_pid"),
  error: text("error"),
  reportJson: text("report_json"),
  marginWarning: integer("margin_warning", { mode: "boolean" }).notNull().default(false),
  priceWarning: integer("price_warning", { mode: "boolean" }).notNull().default(false),
  quoteJson: text("quote_json"),
  rawOutputPath: text("raw_output_path"),
});

export const attachments = sqliteTable("attachments", {
  id: text("id").primaryKey(),
  analysisId: text("analysis_id").notNull(),
  originalName: text("original_name").notNull(),
  storedPath: text("stored_path").notNull(),
  extractedPath: text("extracted_path"),
  mimeType: text("mime_type").notNull(),
  size: integer("size").notNull(),
  createdAt: text("created_at").notNull(),
});

export const analysisEvents = sqliteTable("analysis_events", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  analysisId: text("analysis_id").notNull(),
  status: text("status").notNull(),
  message: text("message").notNull(),
  createdAt: text("created_at").notNull(),
});
