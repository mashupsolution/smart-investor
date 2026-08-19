// @vitest-environment node
import BetterSqlite3 from "better-sqlite3";
import { afterEach, describe, expect, it } from "vitest";
import { isProcessAlive, recoverOrphanedAnalyses } from "@/server/run-recovery";

const databases: BetterSqlite3.Database[] = [];

afterEach(() => {
  for (const database of databases.splice(0)) database.close();
});

function database() {
  const sqlite = new BetterSqlite3(":memory:");
  databases.push(sqlite);
  sqlite.exec(`
    CREATE TABLE analyses (
      id TEXT PRIMARY KEY,
      status TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      completed_at TEXT,
      runner_pid INTEGER,
      error TEXT
    );
    CREATE TABLE analysis_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      analysis_id TEXT NOT NULL,
      status TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);
  return sqlite;
}

describe("analysis restart recovery", () => {
  it("keeps live PID-owned work and interrupts only orphaned active runs", () => {
    const sqlite = database();
    const insert = sqlite.prepare(
      "INSERT INTO analyses (id, status, updated_at, runner_pid) VALUES (?, ?, 'before', ?)",
    );
    insert.run("live", "analyzing", 111);
    insert.run("dead", "researching", 222);
    insert.run("unowned", "queued", null);
    insert.run("complete", "completed", null);

    const recovered = recoverOrphanedAnalyses(sqlite, {
      now: "2026-08-03T16:00:00.000Z",
      processIsAlive: (pid) => pid === 111,
    });

    expect(recovered).toBe(2);
    expect(sqlite.prepare("SELECT status FROM analyses WHERE id = 'live'").pluck().get()).toBe("analyzing");
    expect(sqlite.prepare("SELECT status FROM analyses WHERE id = 'dead'").pluck().get()).toBe("interrupted");
    expect(sqlite.prepare("SELECT status FROM analyses WHERE id = 'unowned'").pluck().get()).toBe("interrupted");
    expect(sqlite.prepare("SELECT status FROM analyses WHERE id = 'complete'").pluck().get()).toBe("completed");
    expect(sqlite.prepare("SELECT COUNT(*) FROM analysis_events").pluck().get()).toBe(2);
    expect(recoverOrphanedAnalyses(sqlite, { processIsAlive: (pid) => pid === 111 })).toBe(0);
  });

  it("recognizes the current Node process as alive", () => {
    expect(isProcessAlive(process.pid)).toBe(true);
    expect(isProcessAlive(0)).toBe(false);
  });
});
