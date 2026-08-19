import { z } from "zod";

export const effortSchema = z.enum(["standard", "deep", "maximum"]);
export type Effort = z.infer<typeof effortSchema>;

export const DEFAULT_EFFORT: Effort = "deep";

/**
 * Reasoning depth requested from each CLI. The values map onto
 * `claude --effort <level>` and `codex -c model_reasoning_effort=<level>`,
 * so a single browser choice produces comparable research budgets.
 */
export const effortConfig: Record<Effort, { claude: string; codex: string; gemini: string }> = {
  standard: { claude: "medium", codex: "medium", gemini: "low" },
  deep: { claude: "high", codex: "high", gemini: "medium" },
  maximum: { claude: "max", codex: "xhigh", gemini: "high" },
};
