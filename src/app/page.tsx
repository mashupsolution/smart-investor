import Link from "next/link";
import { ArrowRight, Database, Search, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { HistoryList } from "@/components/history-list";
import { ProviderCard } from "@/components/provider-card";
import { listAnalyses } from "@/server/repository";
import { providerHealth } from "@/server/providers";
import { getRequestLanguage } from "@/lib/i18n-server";
import { translate } from "@/lib/i18n";

export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = await searchParams;
  const language = await getRequestLanguage();
  const t = (key: Parameters<typeof translate>[1]) => translate(language, key);
  const value = (key: string) => (typeof query[key] === "string" ? query[key] as string : "");
  const from = value("from") ? `${value("from")}T00:00:00.000Z` : undefined;
  const to = value("to") ? `${value("to")}T23:59:59.999Z` : undefined;
  const [analyses, codex, claude, gemini] = await Promise.all([
    listAnalyses({ ticker: value("ticker"), provider: value("provider"), status: value("status"), from, to }),
    providerHealth("codex"),
    providerHealth("claude"),
    providerHealth("gemini"),
  ]);

  return (
    <main id="main-content" tabIndex={-1}>
      <section className="border-b border-border bg-[radial-gradient(circle_at_20%_0%,color-mix(in_srgb,var(--primary)_12%,transparent),transparent_38%)]">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-[1.3fr_0.7fr] lg:px-8 lg:py-20">
          <div className="max-w-3xl">
            <p className="text-sm font-semibold uppercase tracking-[0.16em] text-primary">{t("home.eyebrow")}</p>
            <h1 className="mt-4 text-4xl font-semibold tracking-[-0.035em] sm:text-5xl lg:text-6xl">{t("home.title")}</h1>
            <p className="mt-5 max-w-2xl text-lg leading-8 text-muted-foreground">{t("home.description")}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg"><Link href="/analyses/new">{t("home.analyze")} <ArrowRight className="size-4" aria-hidden="true" /></Link></Button>
              <Button asChild size="lg" variant="outline"><a href="#history">{t("home.historyAction")}</a></Button>
            </div>
          </div>
          <div className="grid content-end gap-3 sm:grid-cols-3 lg:grid-cols-1">
            {[
              [ShieldCheck, t("home.readOnly"), t("home.readOnlyDescription")],
              [Database, t("home.localData"), t("home.localDataDescription")],
              [Search, t("home.sourceLed"), t("home.sourceLedDescription")],
            ].map(([Icon, title, description]) => {
              const IconComponent = Icon as typeof ShieldCheck;
              return (
                <div key={title as string} className="flex gap-3 rounded-2xl border border-border bg-card/75 p-4 backdrop-blur">
                  <IconComponent className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
                  <div><p className="font-semibold">{title as string}</p><p className="mt-1 text-sm leading-5 text-muted-foreground">{description as string}</p></div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <section aria-labelledby="providers-heading">
          <div className="mb-4"><h2 id="providers-heading" className="text-2xl font-semibold tracking-tight">{t("providers.title")}</h2><p className="mt-1 text-muted-foreground">{t("providers.description")}</p></div>
          <div className="grid gap-4 md:grid-cols-3"><ProviderCard health={codex} /><ProviderCard health={claude} /><ProviderCard health={gemini} /></div>
        </section>

        <section id="history" aria-labelledby="history-heading" className="scroll-mt-24 pt-14">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div><h2 id="history-heading" className="text-2xl font-semibold tracking-tight">{t("history.title")}</h2><p className="mt-1 text-muted-foreground">{t("history.description")}</p></div>
            <form className="grid gap-2 sm:grid-cols-2 lg:grid-cols-6" action="/" method="get">
              <Input aria-label={t("history.filterTicker")} name="ticker" defaultValue={value("ticker")} placeholder={t("form.ticker")} className="sm:w-36" />
              <select aria-label={t("history.filterProvider")} name="provider" defaultValue={value("provider")} className="min-h-11 rounded-xl border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <option value="">{t("history.allProviders")}</option><option value="codex">Codex</option><option value="claude">Claude</option><option value="gemini">Gemini</option>
              </select>
              <select aria-label={t("history.filterStatus")} name="status" defaultValue={value("status")} className="min-h-11 rounded-xl border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <option value="">{t("history.allStatuses")}</option><option value="completed">{t("status.completed")}</option><option value="failed">{t("status.failed")}</option><option value="cancelled">{t("status.cancelled")}</option><option value="interrupted">{t("status.interrupted")}</option><option value="analyzing">{t("history.active")}</option>
              </select>
              <Input aria-label={t("history.from")} name="from" type="date" defaultValue={value("from")} />
              <Input aria-label={t("history.to")} name="to" type="date" defaultValue={value("to")} />
              <Button type="submit" variant="outline"><Search className="size-4" aria-hidden="true" /> {t("history.filter")}</Button>
            </form>
          </div>
          <div className="mt-5"><HistoryList analyses={analyses} /></div>
        </section>
      </div>
    </main>
  );
}
