// @vitest-environment node
import { describe, expect, it } from "vitest";
import { providerArguments } from "@/server/providers";

const base = { schemaPath: "/tmp/schema.json", finalPath: "/tmp/final.json", cwd: "/tmp/run", schema: { type: "object" }, effort: "deep" as const, model: "default" };

describe("provider command construction", () => {
  it("runs Codex in an ephemeral read-only sandbox without a shell prompt argument", () => {
    const args = providerArguments({ ...base, provider: "codex" });
    expect(args).toEqual(expect.arrayContaining(["--ephemeral", "--sandbox", "read-only", "--output-schema", "/tmp/schema.json", "-"]));
    expect(args.join(" ")).not.toContain("dangerously");
  });

  it("restricts Claude to read and web research tools", () => {
    const args = providerArguments({ ...base, provider: "claude" });
    expect(args).toEqual(expect.arrayContaining(["--permission-mode", "dontAsk", "Read,Glob,Grep,WebSearch,WebFetch"]));
    expect(args.join(" ")).not.toMatch(/\b(Bash|Edit|Write)\b/);
  });

  it("gives both providers the reasoning depth chosen in the browser", () => {
    expect(providerArguments({ ...base, provider: "claude", effort: "standard" })).toEqual(expect.arrayContaining(["--effort", "medium"]));
    expect(providerArguments({ ...base, provider: "claude", effort: "deep" })).toEqual(expect.arrayContaining(["--effort", "high"]));
    expect(providerArguments({ ...base, provider: "claude", effort: "maximum" })).toEqual(expect.arrayContaining(["--effort", "max"]));
    expect(providerArguments({ ...base, provider: "codex", effort: "standard" })).toEqual(expect.arrayContaining(["-c", "model_reasoning_effort=medium"]));
    expect(providerArguments({ ...base, provider: "codex", effort: "deep" })).toEqual(expect.arrayContaining(["-c", "model_reasoning_effort=high"]));
    expect(providerArguments({ ...base, provider: "codex", effort: "maximum" })).toEqual(expect.arrayContaining(["-c", "model_reasoning_effort=xhigh"]));
  });

  it("keeps the codex reasoning override attached to the exec subcommand", () => {
    const args = providerArguments({ ...base, provider: "codex" });
    expect(args[0]).toBe("exec");
    expect(args[1]).toBe("-c");
  });

  it("omits the model flag unless a specific model was chosen", () => {
    expect(providerArguments({ ...base, provider: "codex" }).join(" ")).not.toContain("-m ");
    expect(providerArguments({ ...base, provider: "claude" })).not.toContain("--model");
    expect(providerArguments({ ...base, provider: "codex", model: "gpt-5.6-sol" })).toEqual(expect.arrayContaining(["-m", "gpt-5.6-sol"]));
    expect(providerArguments({ ...base, provider: "claude", model: "opus" })).toEqual(expect.arrayContaining(["--model", "opus"]));
  });

  it("ignores a model that is not on the provider allowlist", () => {
    expect(providerArguments({ ...base, provider: "claude", model: "gpt-5.6-sol" })).not.toContain("--model");
    expect(providerArguments({ ...base, provider: "codex", model: "opus" }).join(" ")).not.toContain("-m ");
    expect(providerArguments({ ...base, provider: "claude", model: "--dangerously-skip-permissions" })).not.toContain("--model");
  });
});
