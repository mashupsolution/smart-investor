import { z } from "zod";
import type { Provider } from "@/lib/report-schema";

/** Sentinel meaning "pass no --model flag and let the CLI use its own setting". */
export const PROVIDER_DEFAULT_MODEL = "default";

export interface ModelOption {
  value: string;
  label: string;
}

/**
 * Allowlist of selectable models per CLI. Browser input is matched against
 * this list, so only strings defined here can ever reach the process argv.
 * Codex slugs come from the CLI's own model catalogue; Claude entries use the
 * documented aliases that always resolve to the latest build.
 */
export const providerModels: Record<Provider, ModelOption[]> = {
  codex: [
    { value: PROVIDER_DEFAULT_MODEL, label: "Provider default" },
    { value: "gpt-5.6-sol", label: "GPT-5.6-Sol" },
    { value: "gpt-5.6-terra", label: "GPT-5.6-Terra" },
    { value: "gpt-5.6-luna", label: "GPT-5.6-Luna" },
    { value: "gpt-5.5", label: "GPT-5.5" },
    { value: "gpt-5.4", label: "GPT-5.4" },
    { value: "gpt-5.4-mini", label: "GPT-5.4-Mini" },
  ],
  claude: [
    { value: PROVIDER_DEFAULT_MODEL, label: "Provider default" },
    { value: "opus", label: "Claude Opus" },
    { value: "sonnet", label: "Claude Sonnet" },
    { value: "haiku", label: "Claude Haiku" },
    { value: "fable", label: "Claude Fable" },
  ],
  gemini: [
    { value: PROVIDER_DEFAULT_MODEL, label: "Provider default" },
    { value: "gemini-3.1-pro", label: "Gemini 3.1 Pro" },
    { value: "gemini-3.1-flash", label: "Gemini 3.1 Flash" },
  ],
};

export function isSupportedModel(provider: Provider, model: string) {
  return providerModels[provider].some((option) => option.value === model);
}

/** Coerces an unknown selection back to the provider default rather than failing a run. */
export function resolveModel(provider: Provider, model: string | null | undefined) {
  if (!model || !isSupportedModel(provider, model)) return PROVIDER_DEFAULT_MODEL;
  return model;
}

export const modelSelectionSchema = z
  .string()
  .trim()
  .max(64)
  .default(PROVIDER_DEFAULT_MODEL);
