import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { languageConfig, type Language } from "@/lib/language";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(value: string | number | Date, language: Language = "en") {
  return new Intl.DateTimeFormat(languageConfig[language].locale, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export function formatDateOnly(value: string | number | Date, language: Language = "en") {
  const normalized = typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00Z` : value;
  return new Intl.DateTimeFormat(languageConfig[language].locale, { dateStyle: "medium" }).format(new Date(normalized));
}

export function formatMoney(value: number | null, currency = "USD", language: Language = "en", fallback = "Not available") {
  if (value === null || !Number.isFinite(value)) return fallback;
  return new Intl.NumberFormat(languageConfig[language].locale, {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatNumber(value: number, language: Language = "en", options?: Intl.NumberFormatOptions) {
  return new Intl.NumberFormat(languageConfig[language].locale, options).format(value);
}

export function titleCase(value: string) {
  return value
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}
