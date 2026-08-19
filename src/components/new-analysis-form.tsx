"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, Brain, Cpu, FileText, LoaderCircle, LockKeyhole, UploadCloud } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { LanguageSelect } from "@/components/language-select";
import { useLocale } from "@/components/locale-provider";
import type { ProviderHealth } from "@/lib/analysis-types";
import { DEFAULT_EFFORT, effortSchema, type Effort } from "@/lib/effort";
import { providerModels, PROVIDER_DEFAULT_MODEL } from "@/lib/models";
import { cn, titleCase } from "@/lib/utils";

type FormValues = { ticker: string; companyName: string; provider: "codex" | "claude" | "gemini"; effort: Effort; model: string; notes: string };

const EFFORT_LABEL_KEYS = {
  standard: "form.thinkingStandard",
  deep: "form.thinkingDeep",
  maximum: "form.thinkingMaximum",
} as const;

export function NewAnalysisForm({ providers }: { providers: ProviderHealth[] }) {
  const router = useRouter();
  const { language, t } = useLocale();
  const formSchema = useMemo(() => z.object({
    ticker: z.string().trim().min(1, t("form.tickerRequired")).max(20).regex(/^[A-Za-z0-9.^-]+$/, t("form.tickerInvalid")),
    companyName: z.string().trim().max(160),
    provider: z.enum(["codex", "claude", "gemini"]),
    effort: effortSchema,
    model: z.string().trim().min(1),
    notes: z.string().trim().max(10_000),
  }), [t]);
  const [files, setFiles] = useState<File[]>([]);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitTechnicalError, setSubmitTechnicalError] = useState<string | null>(null);
  const firstAvailable = providers.find((provider) => provider.available)?.provider ?? "codex";
  const { register, handleSubmit, control, setValue, formState: { errors, isSubmitting } } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: { ticker: "", companyName: "", provider: firstAvailable, effort: DEFAULT_EFFORT, model: PROVIDER_DEFAULT_MODEL, notes: "" },
  });
  const selectedProvider = useWatch({ control, name: "provider" });
  const selectedHealth = providers.find((provider) => provider.provider === selectedProvider);
  const modelOptions = providerModels[selectedProvider];
  // Model names are provider-specific, so switching CLI falls back to its default.
  useEffect(() => {
    setValue("model", PROVIDER_DEFAULT_MODEL);
  }, [selectedProvider, setValue]);

  async function submit(values: FormValues) {
    setSubmitError(null);
    setSubmitTechnicalError(null);
    if (files.length > 10 || files.some((file) => file.size > 25 * 1024 * 1024)) {
      setSubmitError(t("form.fileError"));
      setTimeout(() => document.getElementById("submit-error")?.focus(), 0);
      return;
    }
    const data = new FormData();
    data.set("ticker", values.ticker);
    data.set("companyName", values.companyName);
    data.set("provider", values.provider);
    data.set("language", language);
    data.set("effort", values.effort);
    data.set("model", values.model);
    data.set("notes", values.notes);
    files.forEach((file) => data.append("attachments", file));
    const response = await fetch("/api/analyses", { method: "POST", body: data });
    const body = await response.json();
    if (!response.ok) {
      setSubmitError(t("form.submitError"));
      setSubmitTechnicalError(typeof body.error === "string" ? body.error : null);
      setTimeout(() => document.getElementById("submit-error")?.focus(), 0);
      return;
    }
    router.push(`/analyses/${body.id}`);
  }

  return (
    <form onSubmit={handleSubmit(submit)} className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <Card>
        <CardHeader><CardTitle>{t("form.cardTitle")}</CardTitle><CardDescription>{t("form.cardDescription")}</CardDescription></CardHeader>
        <CardContent className="grid gap-6">
          {submitError && <div id="submit-error" tabIndex={-1} role="alert" className="rounded-xl border border-destructive/25 bg-destructive/10 p-4 text-sm text-destructive outline-none"><p>{submitError}</p>{submitTechnicalError && <details className="mt-2"><summary className="min-h-11 cursor-pointer py-3 font-semibold">{t("analysis.technicalDetails")}</summary><p className="break-words font-mono text-xs">{submitTechnicalError}</p></details>}</div>}
          <div className="grid gap-5 sm:grid-cols-2">
            <label className="grid gap-2 text-sm font-semibold">{t("form.ticker")}<Input autoFocus autoCapitalize="characters" placeholder="AAPL" {...register("ticker")} aria-invalid={Boolean(errors.ticker)} />{errors.ticker && <span className="font-normal text-destructive">{errors.ticker.message}</span>}</label>
            <label className="grid gap-2 text-sm font-semibold">{t("form.company")} <span className="font-normal text-muted-foreground">{t("form.optional")}</span><Input placeholder="Apple Inc." {...register("companyName")} /></label>
          </div>
          <div className="grid gap-2"><LanguageSelect showLabel /><span className="text-sm text-muted-foreground">{t("form.reportLanguageHelp")}</span></div>
          <fieldset className="grid gap-3"><legend className="text-sm font-semibold">{t("form.provider")}</legend><div className="grid gap-3 sm:grid-cols-2">
            {providers.map((provider) => (
              <label key={provider.provider} className={cn("flex min-h-20 cursor-pointer gap-3 rounded-xl border p-4 transition-colors", selectedProvider === provider.provider ? "border-primary bg-primary/5" : "border-border hover:border-primary/40", !provider.available && "cursor-not-allowed opacity-60")}>
                <input type="radio" value={provider.provider} disabled={!provider.available} {...register("provider")} className="mt-1 size-4 accent-[var(--primary)]" />
                <span><span className="block font-semibold">{titleCase(provider.provider)}</span><span className="mt-1 block font-mono text-xs text-muted-foreground">{provider.version ?? t("providers.unavailable")}</span></span>
              </label>
            ))}
          </div>{errors.provider && <span className="text-sm text-destructive">{t("form.providerRequired")}</span>}{providers.some((provider) => provider.error) && <details className="rounded-xl bg-muted/50 px-4 text-sm text-muted-foreground"><summary className="min-h-11 cursor-pointer py-3 font-semibold">{t("analysis.technicalDetails")}</summary><ul className="grid gap-2 pb-4 font-mono text-xs">{providers.filter((provider) => provider.error).map((provider) => <li key={provider.provider}>{titleCase(provider.provider)}: {provider.error}</li>)}</ul></details>}</fieldset>
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="grid gap-2">
              <label className="grid gap-2 text-sm font-semibold" htmlFor="model">
                <span className="flex items-center gap-2"><Cpu className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />{t("form.model")}</span>
                <select
                  id="model"
                  {...register("model")}
                  className="min-h-11 cursor-pointer rounded-lg border border-input bg-background px-3 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {modelOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.value === PROVIDER_DEFAULT_MODEL ? t("form.modelDefault") : option.label}
                    </option>
                  ))}
                </select>
              </label>
              <span className="text-sm text-muted-foreground">{t("form.modelHelp")}</span>
            </div>
            <div className="grid gap-2">
              <label className="grid gap-2 text-sm font-semibold" htmlFor="effort">
                <span className="flex items-center gap-2"><Brain className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />{t("form.thinkingMode")}</span>
                <select
                  id="effort"
                  {...register("effort")}
                  className="min-h-11 cursor-pointer rounded-lg border border-input bg-background px-3 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {effortSchema.options.map((option) => (
                    <option key={option} value={option}>{t(EFFORT_LABEL_KEYS[option])}</option>
                  ))}
                </select>
              </label>
              <span className="text-sm text-muted-foreground">{t("form.thinkingModeHelp")}</span>
            </div>
          </div>
          <label className="grid gap-2 text-sm font-semibold">{t("form.notes")} <span className="font-normal text-muted-foreground">{t("form.optional")}</span><Textarea placeholder={t("form.notesPlaceholder")} {...register("notes")} /><span className="font-normal text-muted-foreground">{t("form.untrusted")}</span></label>
          <div className="grid gap-2">
            <label htmlFor="attachments" className="flex min-h-32 cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-input bg-muted/30 p-5 text-center transition-colors hover:border-primary/50 hover:bg-primary/5">
              <UploadCloud className="size-6 text-primary" aria-hidden="true" /><span className="mt-2 text-sm font-semibold">{t("form.addSources")}</span><span className="mt-1 text-xs text-muted-foreground">{t("form.sourceLimits")}</span>
            </label>
            <input id="attachments" className="sr-only" type="file" multiple accept=".pdf,.txt,.md,.csv,application/pdf,text/plain,text/markdown,text/csv" onChange={(event) => setFiles(Array.from(event.target.files ?? []))} />
            {files.length > 0 && <ul className="mt-2 grid gap-2">{files.map((file) => <li key={`${file.name}-${file.size}`} className="flex items-center gap-2 rounded-lg bg-muted px-3 py-2 text-sm"><FileText className="size-4 shrink-0 text-primary" aria-hidden="true" /><span className="min-w-0 flex-1 truncate">{file.name}</span><span className="font-mono text-xs text-muted-foreground">{(file.size / 1024 / 1024).toFixed(1)} MB</span></li>)}</ul>}
          </div>
        </CardContent>
      </Card>

      <div className="grid content-start gap-4 lg:sticky lg:top-24">
        <Card><CardHeader><CardTitle className="text-base">{t("form.beforeRun")}</CardTitle></CardHeader><CardContent className="space-y-4 text-sm leading-6 text-muted-foreground"><p className="flex gap-2"><LockKeyhole className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />{t("form.readOnly")}</p><p>{t("form.duration")}</p><p>{t("providers.researchNote")}</p></CardContent></Card>
        <Button type="submit" size="lg" disabled={isSubmitting || !selectedHealth?.available}>{isSubmitting ? <><LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> {t("form.preparing")}</> : t("form.start")}</Button>
        <Button asChild type="button" variant="ghost"><Link href="/"><ArrowLeft className="size-4" aria-hidden="true" /> {t("form.back")}</Link></Button>
      </div>
    </form>
  );
}
