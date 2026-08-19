import type { Metadata } from "next";
import { NewAnalysisForm } from "@/components/new-analysis-form";
import { translate } from "@/lib/i18n";
import { getRequestLanguage } from "@/lib/i18n-server";
import { providerHealth } from "@/server/providers";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const language = await getRequestLanguage();
  return { title: translate(language, "new.metaTitle") };
}

export default async function NewAnalysisPage() {
  const language = await getRequestLanguage();
  const t = translate.bind(null, language);
  const providers = await Promise.all([providerHealth("codex"), providerHealth("claude"), providerHealth("gemini")]);
  return (
    <main id="main-content" tabIndex={-1} className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 max-w-3xl"><p className="text-sm font-semibold uppercase tracking-[0.14em] text-primary">{t("new.eyebrow")}</p><h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">{t("new.title")}</h1><p className="mt-3 text-lg leading-8 text-muted-foreground">{t("new.description")}</p></div>
      <NewAnalysisForm providers={providers} />
    </main>
  );
}
