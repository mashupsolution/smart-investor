import { z } from "zod";

export const languageSchema = z.enum(["en", "vi"]);
export type Language = z.infer<typeof languageSchema>;

export const DEFAULT_LANGUAGE: Language = "en";

export const languageConfig: Record<Language, { label: string; shortLabel: string; locale: string; promptName: string }> = {
  en: { label: "English", shortLabel: "EN", locale: "en-US", promptName: "English" },
  vi: { label: "Tiếng Việt", shortLabel: "VI", locale: "vi-VN", promptName: "Vietnamese" },
};
