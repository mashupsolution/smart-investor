import BetterSqlite3 from "better-sqlite3";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { sql } from "drizzle-orm";
import { DATABASE_PATH } from "@/server/paths";
import { recoverOrphanedAnalyses } from "@/server/run-recovery";
import * as schema from "@/server/db/schema";

mkdirSync(path.dirname(DATABASE_PATH), { recursive: true });

declare global {
  var __valuelensSqlite: BetterSqlite3.Database | undefined;
  var __valuelensInitialized: boolean | undefined;
}

const sqlite = globalThis.__valuelensSqlite ?? new BetterSqlite3(DATABASE_PATH);
if (process.env.NODE_ENV !== "production") globalThis.__valuelensSqlite = sqlite;

sqlite.pragma("journal_mode = WAL");
sqlite.pragma("foreign_keys = ON");

export const db = drizzle(sqlite, { schema });

if (!globalThis.__valuelensInitialized) {
  db.run(sql`
    CREATE TABLE IF NOT EXISTS analyses (
      id TEXT PRIMARY KEY,
      parent_analysis_id TEXT,
      ticker TEXT NOT NULL,
      company_name TEXT,
      provider TEXT NOT NULL,
      provider_version TEXT,
      model TEXT,
      prompt_version TEXT NOT NULL,
      notes TEXT,
      language TEXT NOT NULL DEFAULT 'en',
      effort TEXT NOT NULL DEFAULT 'deep',
      requested_model TEXT NOT NULL DEFAULT 'default',
      status TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      started_at TEXT,
      completed_at TEXT,
      runner_pid INTEGER,
      error TEXT,
      report_json TEXT,
      margin_warning INTEGER NOT NULL DEFAULT 0,
      price_warning INTEGER NOT NULL DEFAULT 0,
      quote_json TEXT,
      raw_output_path TEXT
    )
  `);
  db.run(sql`
    CREATE TABLE IF NOT EXISTS attachments (
      id TEXT PRIMARY KEY,
      analysis_id TEXT NOT NULL REFERENCES analyses(id) ON DELETE CASCADE,
      original_name TEXT NOT NULL,
      stored_path TEXT NOT NULL,
      extracted_path TEXT,
      mime_type TEXT NOT NULL,
      size INTEGER NOT NULL,
      created_at TEXT NOT NULL
    )
  `);
  db.run(sql`
    CREATE TABLE IF NOT EXISTS analysis_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      analysis_id TEXT NOT NULL REFERENCES analyses(id) ON DELETE CASCADE,
      status TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at TEXT NOT NULL
    )
  `);
  db.run(sql`CREATE INDEX IF NOT EXISTS analyses_history_idx ON analyses(created_at DESC)`);
  db.run(sql`CREATE INDEX IF NOT EXISTS events_analysis_idx ON analysis_events(analysis_id, id)`);
  const columns = sqlite.pragma("table_info(analyses)") as Array<{ name: string }>;
  if (!columns.some((column) => column.name === "runner_pid")) {
    sqlite.exec("ALTER TABLE analyses ADD COLUMN runner_pid INTEGER");
  }
  if (!columns.some((column) => column.name === "language")) {
    sqlite.exec("ALTER TABLE analyses ADD COLUMN language TEXT NOT NULL DEFAULT 'en'");
  }
  if (!columns.some((column) => column.name === "effort")) {
    sqlite.exec("ALTER TABLE analyses ADD COLUMN effort TEXT NOT NULL DEFAULT 'deep'");
  }
  if (!columns.some((column) => column.name === "requested_model")) {
    sqlite.exec("ALTER TABLE analyses ADD COLUMN requested_model TEXT NOT NULL DEFAULT 'default'");
  }
  if (!columns.some((column) => column.name === "price_warning")) {
    sqlite.exec("ALTER TABLE analyses ADD COLUMN price_warning INTEGER NOT NULL DEFAULT 0");
  }
  if (!columns.some((column) => column.name === "quote_json")) {
    sqlite.exec("ALTER TABLE analyses ADD COLUMN quote_json TEXT");
  }
  recoverOrphanedAnalyses(sqlite);
  globalThis.__valuelensInitialized = true;
}
