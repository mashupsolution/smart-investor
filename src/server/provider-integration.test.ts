// @vitest-environment node
import { randomUUID } from "node:crypto";
import { chmod, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { cancelProviderRun, runProvider } from "@/server/providers";
import { runDirectory } from "@/server/paths";
import { reportFixture } from "@/test/fixture";

const runIds: string[] = [];
const tempDirs: string[] = [];

afterEach(async () => {
  delete process.env.CODEX_CLI_PATH;
  delete process.env.FAKE_REPORT;
  for (const id of runIds.splice(0)) await rm(runDirectory(id), { recursive: true, force: true });
  for (const directory of tempDirs.splice(0)) await rm(directory, { recursive: true, force: true });
});

async function fakeCodex(scriptBody: string) {
  const directory = await mkdtemp(path.join(os.tmpdir(), "valuelens-fake-cli-"));
  tempDirs.push(directory);
  const executable = path.join(directory, "codex");
  await writeFile(executable, `#!/usr/bin/env node\n${scriptBody}\n`, "utf8");
  await chmod(executable, 0o755);
  process.env.CODEX_CLI_PATH = executable;
}

describe.sequential("provider process integration", () => {
  it("captures schema-constrained Codex output and normalized stages", async () => {
    await fakeCodex(`
      const fs = require("node:fs");
      const args = process.argv.slice(2);
      const schema = JSON.parse(fs.readFileSync(args[args.indexOf("--output-schema") + 1], "utf8"));
      if (JSON.stringify(schema).includes('"format":"uri"')) process.exit(64);
      const output = args[args.indexOf("--output-last-message") + 1];
      fs.writeFileSync(output, process.env.FAKE_REPORT);
      console.log(JSON.stringify({ type: "item.started", item: { type: "web_search" } }));
    `);
    process.env.FAKE_REPORT = JSON.stringify(reportFixture);
    const analysisId = randomUUID();
    runIds.push(analysisId);
    const stages: string[] = [];
    const result = await runProvider({
      analysisId,
      provider: "codex",
      prompt: "Analyze fixture",
      attempt: 1,
      effort: "deep",
      model: "default",
      onStage: async (status) => { stages.push(status); },
    });
    expect(JSON.parse(result.output)).toMatchObject({ schemaVersion: "1.0" });
    expect(stages).toContain("researching");
  });

  it("terminates a running provider on cancellation", async () => {
    await fakeCodex(`setTimeout(() => {}, 10_000);`);
    const analysisId = randomUUID();
    runIds.push(analysisId);
    const pending = runProvider({ analysisId, provider: "codex", prompt: "Wait", attempt: 1, effort: "deep", model: "default", onStage: async () => undefined });
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(cancelProviderRun(analysisId)).toBe(true);
    await expect(pending).rejects.toThrow(/Provider exited/);
  });
});
