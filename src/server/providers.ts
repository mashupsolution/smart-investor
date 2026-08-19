import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { appendFile, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { ProviderHealth } from "@/lib/analysis-types";
import { effortConfig, type Effort } from "@/lib/effort";
import { PROVIDER_DEFAULT_MODEL, resolveModel } from "@/lib/models";
import type { AnalysisStatus, Provider } from "@/lib/report-schema";
import { reportJsonSchema } from "@/lib/report-schema";
import { runDirectory } from "@/server/paths";

const MAX_STDOUT_BYTES = 10 * 1024 * 1024;
const MAX_STDERR_BYTES = 2 * 1024 * 1024;
const DEFAULT_TIMEOUT = 20 * 60 * 1000;

declare global {
  var __valuelensProcesses: Map<string, ChildProcessWithoutNullStreams> | undefined;
}

const activeProcesses = globalThis.__valuelensProcesses ?? new Map<string, ChildProcessWithoutNullStreams>();
globalThis.__valuelensProcesses = activeProcesses;

function configuredPath(provider: Provider) {
  if (provider === "codex") return process.env.CODEX_CLI_PATH;
  if (provider === "claude") return process.env.CLAUDE_CLI_PATH;
  return process.env.AGY_CLI_PATH;
}

export async function findExecutable(provider: Provider) {
  const override = configuredPath(provider);
  if (override) return path.isAbsolute(override) ? override : null;
  const binaryName = provider === "gemini" ? "agy" : provider;
  return new Promise<string | null>((resolve) => {
    const child = spawn("/usr/bin/which", [binaryName], { shell: false, stdio: ["ignore", "pipe", "ignore"] });
    let output = "";
    child.stdout.on("data", (chunk) => (output += chunk.toString()));
    child.once("error", () => resolve(null));
    child.once("close", (code) => {
      const candidate = output.trim().split("\n")[0];
      resolve(code === 0 && path.isAbsolute(candidate) ? candidate : null);
    });
  });
}

async function commandVersion(executable: string) {
  return new Promise<string>((resolve, reject) => {
    const child = spawn(executable, ["--version"], { shell: false, stdio: ["ignore", "pipe", "pipe"] });
    let output = "";
    child.stdout.on("data", (chunk) => (output += chunk.toString()));
    child.stderr.on("data", (chunk) => (output += chunk.toString()));
    child.once("error", reject);
    child.once("close", (code) => (code === 0 ? resolve(output.trim().split("\n").at(-1) ?? "unknown") : reject(new Error(output.trim()))));
  });
}

export async function providerHealth(provider: Provider): Promise<ProviderHealth> {
  const executable = await findExecutable(provider);
  if (!executable) {
    return {
      provider,
      available: false,
      executable: null,
      version: null,
      researchNote: "Install and authenticate this CLI before starting an analysis.",
      error: `${provider} executable was not found`,
    };
  }
  try {
    return {
      provider,
      available: true,
      executable,
      version: await commandVersion(executable),
      researchNote: "Web research depends on the tools enabled in your local CLI session.",
      error: null,
    };
  } catch (error) {
    return {
      provider,
      available: false,
      executable,
      version: null,
      researchNote: "The CLI was found but could not be started.",
      error: error instanceof Error ? error.message : "Provider check failed",
    };
  }
}

export interface ProviderRunResult {
  output: string;
  model: string | null;
  rawOutputPath: string;
}

export function providerArguments(input: {
  provider: Provider;
  schemaPath: string;
  finalPath: string;
  cwd: string;
  schema: Record<string, unknown>;
  effort: Effort;
  model: string;
}) {
  const reasoning = effortConfig[input.effort];
  // Re-checked against the allowlist here so nothing outside it reaches argv.
  const model = resolveModel(input.provider, input.model);
  const modelArgs = (flag: string) => (model === PROVIDER_DEFAULT_MODEL ? [] : [flag, model]);
  if (input.provider === "codex") {
    return [
      "exec",
      ...modelArgs("-m"),
      "-c",
      `model_reasoning_effort=${reasoning.codex}`,
      "--json",
      "--ephemeral",
      "--skip-git-repo-check",
      "--sandbox",
      "read-only",
      "--output-schema",
      input.schemaPath,
      "--output-last-message",
      input.finalPath,
      "-C",
      input.cwd,
      "-",
    ];
  }
  if (input.provider === "gemini") {
    return [
      "--input-format",
      "text",
      "--output-format",
      "stream-json",
      "--dangerously-skip-permissions",
      "--sandbox",
      "--effort",
      reasoning.gemini,
      ...modelArgs("--model"),
      "--json-schema",
      input.schemaPath,
    ];
  }

  const researchTools = "Read,Glob,Grep,WebSearch,WebFetch";
  return [
    "-p",
    "--output-format",
    "stream-json",
    "--verbose",
    "--no-session-persistence",
    "--permission-mode",
    "dontAsk",
    "--effort",
    reasoning.claude,
    ...modelArgs("--model"),
    "--tools",
    researchTools,
    "--allowedTools",
    researchTools,
    "--json-schema",
    JSON.stringify(input.schema),
  ];
}

function normalizedStage(line: string): { status: AnalysisStatus; message: string } | null {
  const lower = line.toLowerCase();
  if (lower.includes("web_search") || lower.includes("websearch") || lower.includes("web_fetch") || lower.includes("webfetch")) {
    return { status: "researching", message: "Researching public sources" };
  }
  if (lower.includes("tool") || lower.includes("item.started") || lower.includes("content_block_start")) {
    return { status: "analyzing", message: "Analyzing evidence" };
  }
  return null;
}

export async function runProvider(input: {
  analysisId: string;
  provider: Provider;
  prompt: string;
  attempt: number;
  effort: Effort;
  model: string;
  onStage: (status: AnalysisStatus, message: string) => Promise<void>;
}): Promise<ProviderRunResult> {
  const executable = await findExecutable(input.provider);
  if (!executable) throw new Error(`${input.provider} CLI is not installed or not executable`);
  const cwd = runDirectory(input.analysisId);
  const attemptDir = path.join(cwd, `attempt-${input.attempt}`);
  await mkdir(attemptDir, { recursive: true });
  const schemaPath = path.join(attemptDir, "analysis.schema.json");
  const finalPath = path.join(attemptDir, "final.json");
  const rawOutputPath = path.join(attemptDir, "events.jsonl");
  const stderrPath = path.join(attemptDir, "stderr.log");
  const schema = reportJsonSchema();
  await writeFile(schemaPath, JSON.stringify(schema, null, 2));

  const args = providerArguments({ provider: input.provider, schemaPath, finalPath, cwd, schema, effort: input.effort, model: input.model });

  return new Promise<ProviderRunResult>((resolve, reject) => {
    const child = spawn(executable, args, {
      cwd,
      shell: false,
      stdio: ["pipe", "pipe", "pipe"],
      env: { ...process.env, NO_COLOR: "1", FORCE_COLOR: "0" },
    });
    activeProcesses.set(input.analysisId, child);
    let stdoutBytes = 0;
    let stderrBytes = 0;
    let stdoutBuffer = "";
    let finalOutput = "";
    let model: string | null = null;
    let settled = false;
    const timeoutMs = Number(process.env.ANALYSIS_TIMEOUT_MS) || DEFAULT_TIMEOUT;

    const fail = (error: Error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      activeProcesses.delete(input.analysisId);
      reject(error);
    };

    const timeout = setTimeout(() => {
      child.kill("SIGTERM");
      setTimeout(() => child.kill("SIGKILL"), 5_000).unref();
      fail(new Error("Analysis exceeded the 20-minute time limit"));
    }, timeoutMs);
    timeout.unref();

    child.stdout.on("data", (chunk: Buffer) => {
      stdoutBytes += chunk.length;
      if (stdoutBytes > MAX_STDOUT_BYTES) {
        child.kill("SIGTERM");
        fail(new Error("Provider output exceeded the 10 MB safety limit"));
        return;
      }
      const text = chunk.toString("utf8");
      void appendFile(rawOutputPath, text);
      stdoutBuffer += text;
      const lines = stdoutBuffer.split("\n");
      stdoutBuffer = lines.pop() ?? "";
      for (const line of lines) {
        if (!line.trim()) continue;
        const stage = normalizedStage(line);
        if (stage) void input.onStage(stage.status, stage.message);
        if (input.provider === "claude") {
          try {
            const event = JSON.parse(line) as Record<string, unknown>;
            if (event.type === "result" && typeof event.result === "string") finalOutput = event.result;
            if (typeof event.model === "string") model = event.model;
          } catch {}
        } else if (input.provider === "gemini") {
          try {
            const event = JSON.parse(line) as any;
            if (event.event === "result") {
              if (event.result?.structured_output !== undefined) {
                finalOutput = JSON.stringify(event.result.structured_output);
              } else if (typeof event.result?.response === "string") {
                let text = event.result.response.trim();
                if (text.startsWith("```")) {
                  text = text.replace(/^```[a-z]*\n/, "").replace(/\n```$/, "").trim();
                }
                finalOutput = text;
              }
            }
            if (event.event === "init" && typeof event.init?.model === "string") {
              model = event.init.model;
            }
          } catch {}
        }
      }
    });

    child.stderr.on("data", (chunk: Buffer) => {
      stderrBytes += chunk.length;
      if (stderrBytes <= MAX_STDERR_BYTES) void appendFile(stderrPath, chunk);
    });
    child.stdin.once("error", () => undefined);
    child.stdin.end(input.prompt);
    child.once("error", fail);
    child.once("close", async (code, signal) => {
      if (settled) return;
      clearTimeout(timeout);
      activeProcesses.delete(input.analysisId);
      if (code !== 0) {
        const stderr = await readFile(stderrPath, "utf8").catch(() => "");
        fail(new Error(`Provider exited ${signal ? `with ${signal}` : `with code ${code}`}: ${stderr.slice(-1200).trim()}`));
        return;
      }
      if (input.provider === "codex") {
        finalOutput = await readFile(finalPath, "utf8").catch(() => "");
      }
      if (!finalOutput.trim()) {
        fail(new Error("Provider completed without a final JSON result"));
        return;
      }
      settled = true;
      resolve({ output: finalOutput.trim(), model, rawOutputPath });
    });
  });
}

export function cancelProviderRun(analysisId: string) {
  const child = activeProcesses.get(analysisId);
  if (!child) return false;
  child.kill("SIGTERM");
  setTimeout(() => {
    if (!child.killed) child.kill("SIGKILL");
  }, 5_000).unref();
  return true;
}
