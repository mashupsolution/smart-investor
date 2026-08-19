"use client";

import { Languages } from "lucide-react";
import { useLocale } from "@/components/locale-provider";
import { languageSchema, type Language } from "@/lib/language";
import { cn } from "@/lib/utils";

export function LanguageSelect({ className, showLabel = false }: { className?: string; showLabel?: boolean }) {
  const { language, setLanguage, t } = useLocale();
  return (
    <label className={cn("flex min-h-11 items-center gap-2", className)}>
      <Languages className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      {showLabel && <span className="text-sm font-semibold">{t("form.reportLanguage")}</span>}
      <select
        aria-label={t("nav.language")}
        value={language}
        onChange={(event) => setLanguage(languageSchema.parse(event.target.value) as Language)}
        className="min-h-11 cursor-pointer rounded-lg border border-input bg-background px-2 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <option value="en">EN</option>
        <option value="vi">VI</option>
      </select>
    </label>
  );
}
