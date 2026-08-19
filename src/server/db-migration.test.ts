// @vitest-environment node
import { mkdtemp, mkdir, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import Database from "better-sqlite3";
import { afterEach, describe, expect, it, vi } from "vitest";

let temporaryDirectory: string | null = null;

afterEach(async () => {
  const globals = globalThis as typeof globalThis & { __valuelensSqlite?: { close(): void }; __valuelensInitialized?: boolean };
  globals.__valuelensSqlite?.close();
  delete globals.__valuelensSqlite;
  delete globals.__valuelensInitialized;
  vi.doUnmock("@/server/paths");
  vi.resetModules();
  if (temporaryDirectory) await rm(temporaryDirectory, { recursive: true, force: true });
});

describe.sequential("database column migrations", () => {
  it("adds new columns to an existing database and defaults old rows", async () => {
    temporaryDirectory = await mkdtemp(path.join(os.tmpdir(), "valuelens-language-migration-"));
    const dataDirectory = path.join(temporaryDirectory, ".data");
    const databasePath = path.join(dataDirectory, "valuelens.db");
    await mkdir(dataDirectory, { recursive: true });
    const legacy = new Database(databasePath);
    legacy.exec(`CREATE TABLE analyses (
      id TEXT PRIMARY KEY, parent_analysis_id TEXT, ticker TEXT NOT NULL, company_name TEXT,
      provider TEXT NOT NULL, provider_version TEXT, model TEXT, prompt_version TEXT NOT NULL,
      notes TEXT, status TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
      started_at TEXT, completed_at TEXT, runner_pid INTEGER, error TEXT, report_json TEXT,
      margin_warning INTEGER NOT NULL DEFAULT 0, raw_output_path TEXT
    )`);
    legacy.prepare("INSERT INTO analyses (id, ticker, provider, prompt_version, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)").run("legacy", "LEG", "codex", "1.0", "completed", new Date().toISOString(), new Date().toISOString());
    legacy.close();

    vi.doMock("@/server/paths", () => ({ DATA_DIR: dataDirectory, DATABASE_PATH: databasePath, RUNS_DIR: path.join(dataDirectory, "runs") }));
    await import("@/server/db");
    const sqlite = (globalThis as typeof globalThis & { __valuelensSqlite: Database.Database }).__valuelensSqlite;
    const row = sqlite
      .prepare("SELECT language, effort, requested_model, price_warning, quote_json FROM analyses WHERE id = ?")
      .get("legacy") as { language: string; effort: string; requested_model: string; price_warning: number; quote_json: string | null };
    expect(row).toEqual({ language: "en", effort: "deep", requested_model: "default", price_warning: 0, quote_json: null });
  });
});
