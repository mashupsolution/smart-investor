"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Ban, Clock3, LoaderCircle, RefreshCcw, RotateCcw, Trash2 } from "lucide-react";
import { ReportView } from "@/components/report-view";
import { useLocale } from "@/components/locale-provider";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import type { AnalysisRecord } from "@/lib/analysis-types";
import { terminalStatuses } from "@/lib/report-schema";
import { formatDate, titleCase } from "@/lib/utils";
import { translationKey } from "@/lib/i18n";

function elapsedSince(value: string) {
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 1000));
  const minutes = Math.floor(seconds / 60);
  return minutes ? `${minutes}m ${seconds % 60}s` : `${seconds}s`;
}

function RunProgress({ analysis, elapsed, onCancel, busy }: { analysis: AnalysisRecord; elapsed: string; onCancel: () => void; busy: boolean }) {
  const { t } = useLocale();
  const steps = ["preparing", "researching", "analyzing", "validating"];
  const current = Math.max(0, steps.indexOf(analysis.status));
  return (
    <div className="mx-auto max-w-3xl py-10 sm:py-16">
      <Card>
        <CardHeader><div className="flex items-center justify-between gap-3"><StatusBadge status={analysis.status} /><span className="flex items-center gap-1.5 font-mono text-sm text-muted-foreground"><Clock3 className="size-4" aria-hidden="true" />{elapsed}</span></div><CardTitle className="mt-5 text-2xl">{t("analysis.analyzing", { company: analysis.companyName || analysis.ticker })}</CardTitle><p className="leading-7 text-muted-foreground">{t("analysis.progressDescription", { provider: titleCase(analysis.provider) })}</p></CardHeader>
        <CardContent>
          <ol className="grid gap-3" aria-label={t("analysis.progressLabel")}>{steps.map((step, index) => { const done = index < current; const active = index === current; return <li key={step} className={`flex min-h-14 items-center gap-3 rounded-xl border p-4 ${active ? "border-primary bg-primary/5" : "border-border"}`}><span className={`grid size-7 shrink-0 place-items-center rounded-full font-mono text-xs font-semibold ${done ? "bg-success text-white" : active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>{done ? "✓" : index + 1}</span><span className={active ? "font-semibold" : "text-muted-foreground"}>{t(translationKey("status", step))}</span>{active && <LoaderCircle className="ml-auto size-4 animate-spin text-primary motion-reduce:animate-none" aria-hidden="true" />}</li>; })}</ol>
          <div aria-live="polite" className="mt-5 rounded-xl bg-muted/60 p-4 text-sm text-muted-foreground">{analysis.status === "queued" ? t("analysis.waiting") : t(`stage.${analysis.status}Message` as "stage.preparingMessage")}</div>
          <div className="mt-6 flex justify-end"><Button variant="outline" onClick={onCancel} disabled={busy}><Ban className="size-4" aria-hidden="true" /> {t("analysis.cancel")}</Button></div>
        </CardContent>
      </Card>
      <div className="mt-5 grid gap-3 sm:grid-cols-3"><Skeleton className="h-24" /><Skeleton className="h-24" /><Skeleton className="h-24" /></div>
    </div>
  );
}

export function AnalysisView({ initialAnalysis }: { initialAnalysis: AnalysisRecord }) {
  const router = useRouter();
  const { language, t } = useLocale();
  const [analysis, setAnalysis] = useState(initialAnalysis);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionTechnicalError, setActionTechnicalError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const active = !terminalStatuses.includes(analysis.status);
  const elapsed = elapsedSince(analysis.startedAt ?? analysis.createdAt);
  void tick;

  const refresh = useCallback(async () => {
    const response = await fetch(`/api/analyses/${analysis.id}`, { cache: "no-store" });
    if (response.ok) setAnalysis((await response.json()).analysis);
  }, [analysis.id]);

  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => setTick((value) => value + 1), 1_000);
    const source = new EventSource(`/api/analyses/${analysis.id}/events`);
    source.onmessage = () => {
      void refresh();
    };
    source.addEventListener("done", () => { source.close(); void refresh(); router.refresh(); });
    return () => { clearInterval(timer); source.close(); };
  }, [active, analysis.id, refresh, router]);

  async function action(kind: "cancel" | "retry" | "delete") {
    setBusy(true); setActionError(null); setActionTechnicalError(null);
    try {
      const response = await fetch(`/api/analyses/${analysis.id}${kind === "delete" ? "" : `/${kind}`}`, { method: kind === "delete" ? "DELETE" : "POST" });
      const body = response.status === 204 ? null : await response.json();
      if (!response.ok) throw new Error(body?.error ?? `Could not ${kind} analysis`);
      if (kind === "delete") router.replace("/");
      else if (kind === "retry") router.push(`/analyses/${body.id}`);
      else await refresh();
    } catch (error) { setActionError(t("analysis.actionFailed")); setActionTechnicalError(error instanceof Error ? error.message : null); }
    finally { setBusy(false); }
  }

  if (active) return <main id="main-content" tabIndex={-1} className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8"><RunProgress analysis={analysis} elapsed={elapsed} onCancel={() => void action("cancel")} busy={busy} /></main>;

  return (
    <main id="main-content" tabIndex={-1}>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3 py-5">
          <Button asChild variant="ghost" size="sm"><Link href="/"><ArrowLeft className="size-4" aria-hidden="true" /> {t("analysis.history")}</Link></Button>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={analysis.status} />
            <Button variant="outline" size="sm" disabled={busy} onClick={() => void action("retry")}><RotateCcw className="size-4" aria-hidden="true" /> {t("analysis.retry")}</Button>
            <AlertDialog><AlertDialogTrigger asChild><Button variant="ghost" size="sm" disabled={busy} className="text-destructive hover:text-destructive"><Trash2 className="size-4" aria-hidden="true" /> {t("analysis.delete")}</Button></AlertDialogTrigger><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>{t("analysis.deleteTitle")}</AlertDialogTitle><AlertDialogDescription>{t("analysis.deleteDescription")}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>{t("analysis.keep")}</AlertDialogCancel><AlertDialogAction onClick={() => void action("delete")}>{t("analysis.deletePermanently")}</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
          </div>
        </div>
        {actionError && <div role="alert" className="mb-5 rounded-xl border border-destructive/25 bg-destructive/10 p-4 text-sm text-destructive"><p>{actionError}</p>{actionTechnicalError && <details className="mt-2"><summary className="min-h-11 cursor-pointer py-3 font-semibold">{t("analysis.technicalDetails")}</summary><p className="break-words font-mono text-xs">{actionTechnicalError}</p></details>}</div>}
        {analysis.status === "completed" && analysis.report ? <ReportView report={analysis.report} marginWarning={analysis.marginWarning} priceWarning={analysis.priceWarning} quote={analysis.quote} /> : (
          <div className="mx-auto max-w-2xl py-14"><Card><CardHeader><StatusBadge status={analysis.status} /><CardTitle className="mt-4 text-2xl">{t("analysis.failedTitle")}</CardTitle></CardHeader><CardContent><p className="leading-7 text-muted-foreground">{t("analysis.failedFallback")}</p>{analysis.error && <details className="mt-4 rounded-xl border bg-muted/30 p-4"><summary className="cursor-pointer font-semibold">{t("analysis.technicalDetails")}</summary><p className="mt-3 break-words font-mono text-xs text-muted-foreground">{analysis.error}</p></details>}<div className="mt-6 flex flex-wrap gap-3"><Button onClick={() => void action("retry")} disabled={busy}>{busy ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <RefreshCcw className="size-4" aria-hidden="true" />} {t("analysis.retryWith", { provider: titleCase(analysis.provider) })}</Button><Button asChild variant="outline"><Link href="/analyses/new">{t("analysis.startDifferent")}</Link></Button></div><p className="mt-6 text-xs text-muted-foreground">{t("analysis.created", { date: formatDate(analysis.createdAt, language), version: analysis.promptVersion })}</p></CardContent></Card></div>
        )}
      </div>
    </main>
  );
}
