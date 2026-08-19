"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { translate, type TranslationKey } from "@/lib/i18n";
import { DEFAULT_LANGUAGE, languageSchema, type Language } from "@/lib/language";

const STORAGE_KEY = "valuelens.locale";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

interface LocaleContextValue {
  language: Language;
  setLanguage: (language: Language) => void;
  t: (key: TranslationKey, values?: Record<string, string | number>) => string;
}

const LocaleContext = createContext<LocaleContextValue | null>(null);

function persistLanguage(language: Language) {
  localStorage.setItem(STORAGE_KEY, language);
  document.cookie = `valuelens_locale=${language}; path=/; max-age=${COOKIE_MAX_AGE}; SameSite=Lax`;
  document.documentElement.lang = language;
}

export function LocaleProvider({ initialLanguage = DEFAULT_LANGUAGE, children }: { initialLanguage?: Language; children: React.ReactNode }) {
  const router = useRouter();
  const [language, setLanguageState] = useState<Language>(initialLanguage);

  useEffect(() => {
    const stored = languageSchema.safeParse(localStorage.getItem(STORAGE_KEY));
    if (stored.success && stored.data !== language) {
      const timer = window.setTimeout(() => {
        setLanguageState(stored.data);
        persistLanguage(stored.data);
        router.refresh();
      }, 0);
      return () => window.clearTimeout(timer);
    }
    persistLanguage(language);
  }, [language, router]);

  const setLanguage = useCallback((next: Language) => {
    setLanguageState(next);
    persistLanguage(next);
    router.refresh();
  }, [router]);

  const value = useMemo<LocaleContextValue>(() => ({
    language,
    setLanguage,
    t: (key, values) => translate(language, key, values),
  }), [language, setLanguage]);

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale() {
  const value = useContext(LocaleContext);
  if (!value) throw new Error("useLocale must be used within LocaleProvider");
  return value;
}
