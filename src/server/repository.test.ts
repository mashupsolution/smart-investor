// @vitest-environment node
import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import type BetterSqlite3 from "better-sqlite3";
import { reportFixture } from "@/test/fixture";

let temporaryDirectory: string | null = null;

afterEach(async () => {
  const globals = globalThis as typeof globalThis & {
    __valuelensSqlite?: { close(): void };
    __valuelensInitialized?: boolean;
  };
  globals.__valuelensSqlite?.close();
  delete globals.__valuelensSqlite;
  delete globals.__valuelensInitialized;
  vi.doUnmock("@/server/paths");
  vi.resetModules();
  if (temporaryDirectory) await rm(temporaryDirectory, { recursive: true, force: true });
  temporaryDirectory = null;
});

describe.sequential("analysis status persistence", () => {
  it("does not let late progress or completion overwrite a terminal status", async () => {
    temporaryDirectory = await mkdtemp(path.join(os.tmpdir(), "valuelens-repository-"));
    const dataDirectory = path.join(temporaryDirectory, ".data");
    const runsDirectory = path.join(dataDirectory, "runs");
    vi.doMock("@/server/paths", () => ({
      DATA_DIR: dataDirectory,
      DATABASE_PATH: path.join(dataDirectory, "valuelens.db"),
      RUNS_DIR: runsDirectory,
      runDirectory: (id: string) => path.join(runsDirectory, id),
    }));

    const repository = await import("@/server/repository");
    const id = randomUUID();
    await repository.createAnalysis({
      id,
      ticker: "TEST",
      companyName: null,
      provider: "codex",
      language: "en",
      effort: "deep",
      requestedModel: "default",
      notes: null,
      promptVersion: "1.0",
    });
    expect(await repository.claimAnalysis(id, 12345)).toBe(true);
    expect(await repository.setAnalysisStatus(id, "cancelled", "Cancelled for test")).toBe(true);
    expect(await repository.setAnalysisStatus(id, "analyzing", "Late progress")).toBe(false);
    expect(await repository.completeAnalysis(id, JSON.stringify(reportFixture), {
      providerVersion: "test",
      model: null,
      marginWarning: false,
      priceWarning: false,
      quote: null,
      rawOutputPath: "/tmp/test.jsonl",
    })).toBe(false);

    const record = await repository.getAnalysis(id);
    expect(record?.status).toBe("cancelled");
    expect(record?.report).toBeNull();
    const sqlite = (globalThis as typeof globalThis & { __valuelensSqlite: BetterSqlite3.Database }).__valuelensSqlite;
    expect(sqlite.prepare("SELECT runner_pid FROM analyses WHERE id = ?").pluck().get(id)).toBeNull();
    expect((await repository.getEvents(id)).map((event) => event.status)).toEqual([
      "queued",
      "preparing",
      "cancelled",
    ]);
  });
});
