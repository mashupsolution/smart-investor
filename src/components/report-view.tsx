"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { LucideIcon } from "lucide-react";
import {
  Activity,
  AlertTriangle,
  BadgeCheck,
  Banknote,
  BookOpen,
  Building2,
  CalendarDays,
  ChartNoAxesCombined,
  CircleDollarSign,
  ExternalLink,
  Eye,
  FileText,
  Gauge,
  Globe2,
  Languages,
  Landmark,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Target,
  Terminal,
  TrendingDown,
  TrendingUp,
  UsersRound,
  WalletCards,
} from "lucide-react";
import { AnimatedDisclosure } from "@/components/animated-disclosure";
import { EvidenceLinks } from "@/components/evidence-links";
import { useLocale } from "@/components/locale-provider";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { ValuationRange } from "@/components/valuation-range";
import { StrengthRiskCard } from "@/components/strength-risk-card";
import { languageConfig } from "@/lib/language";
import type { Quote } from "@/lib/analysis-types";
import type { AnalysisReport } from "@/lib/report-schema";
import { calculatedMarginOfSafety } from "@/lib/report-schema";
import { translationKey, type TranslationKey } from "@/lib/i18n";
import { cn, formatDateOnly, formatMoney, formatNumber, titleCase } from "@/lib/utils";

gsap.registerPlugin(ScrollTrigger);

type Assessment = AnalysisReport["business"]["quality"];
type Source = AnalysisReport["sources"][number];

function assessmentVariant(level: string) {
  if (["exceptional", "strong", "high", "improving"].includes(level)) return "success" as const;
  if (["weak", "very_weak", "low", "eroding"].includes(level)) return "destructive" as const;
  return "warning" as const;
}

function decisionVariant(decision: AnalysisReport["conclusion"]["decision"]) {
  if (decision === "BUY") return "success" as const;
  if (decision === "AVOID" || decision === "SELL") return "destructive" as const;
  return "warning" as const;
}

function DecisionIcon({ decision, className }: { decision: AnalysisReport["conclusion"]["decision"]; className?: string }) {
  const Icon = decision === "BUY" ? TrendingUp : decision === "SELL" || decision === "AVOID" ? TrendingDown : decision === "INSUFFICIENT_DATA" ? AlertTriangle : Eye;
  return <Icon className={className} aria-hidden="true" />;
}

function ScoreBar({ score }: { score: number }) {
  const { language } = useLocale();
  return (
    <div className="mt-3" role="progressbar" aria-label={`${formatNumber(score, language)} / 100`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={score}>
      <div className="h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${score}%` }} /></div>
    </div>
  );
}

function InsightCard({
  icon: Icon,
  title,
  assessment,
  children,
}: {
  icon: LucideIcon;
  title: string;
  assessment: Assessment;
  children?: React.ReactNode;
}) {
  const { language, t } = useLocale();
  return (
    <Card className="motion-item h-full overflow-hidden">
      <CardContent className="p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Icon className="size-5" aria-hidden="true" /></span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">{title}</h3><Badge variant={assessmentVariant(assessment.level)}>{t(translationKey("level", assessment.level))}{assessment.score !== null ? ` · ${formatNumber(assessment.score, language)}` : ""}</Badge></div>
            {assessment.score !== null && <ScoreBar score={assessment.score} />}
          </div>
        </div>
        <AnimatedDisclosure label={t("report.viewRationale")} className="mt-4 border-0 bg-muted/45" buttonClassName="px-3">
          <p className="text-sm leading-6 text-muted-foreground">{assessment.rationale}</p>
          {children}
          <EvidenceLinks sourceIds={assessment.sourceIds} />
        </AnimatedDisclosure>
      </CardContent>
    </Card>
  );
}

function SectionHeading({ eyebrow, title, icon: Icon }: { eyebrow: string; title: string; icon: LucideIcon }) {
  return (
    <div className="mb-5 flex items-start gap-3">
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Icon className="size-5" aria-hidden="true" /></span>
      <div><p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">{eyebrow}</p><h2 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h2></div>
    </div>
  );
}

function StatTile({ icon: Icon, label, value, mono = false }: { icon: LucideIcon; label: string; value: React.ReactNode; mono?: boolean }) {
  return (
    <div className="motion-item flex min-h-24 items-start gap-3 rounded-xl border border-border bg-card p-4">
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary"><Icon className="size-4" aria-hidden="true" /></span>
      <div className="min-w-0"><p className="text-xs font-medium text-muted-foreground">{label}</p><div className={cn("mt-1 break-words text-sm font-semibold sm:text-base", mono && "font-mono")}>{value}</div></div>
    </div>
  );
}

function safeDate(value: string, language: "en" | "vi") {
  try { return formatDateOnly(value, language); } catch { return value; }
}

/** Market price plus the trade date it belongs to, so a stale quote is visible. */
function MarketPriceValue({
  report,
  quote,
  language,
  unavailable,
  t,
}: {
  report: AnalysisReport;
  quote: Quote | null;
  language: "en" | "vi";
  unavailable: string;
  t: (key: TranslationKey) => string;
}) {
  const priceAsOf = report.valuation.priceAsOf;
  return (
    <>
      <span>{formatMoney(report.valuation.currentPrice, report.valuation.currency, language, unavailable)}</span>
      <span className="mt-1 block font-sans text-xs font-normal text-muted-foreground">
        {priceAsOf ? `${t("report.priceAsOf")}: ${safeDate(priceAsOf, language)}` : t("report.priceUnverified")}
        {quote ? ` · ${quote.source}` : ""}
      </span>
    </>
  );
}

function SourceIcon({ source }: { source: Source }) {
  const Icon = source.kind === "web" ? Globe2 : FileText;
  return <Icon className="size-4" aria-hidden="true" />;
}

export function ReportView({
  report,
  marginWarning,
  priceWarning,
  quote,
}: {
  report: AnalysisReport;
  marginWarning: boolean;
  priceWarning: boolean;
  quote: Quote | null;
}) {
  const container = useRef<HTMLDivElement>(null);
  const { language, t } = useLocale();
  const [activeChapter, setActiveChapter] = useState("overview");
  const margin = calculatedMarginOfSafety(report);
  const unavailable = t("report.notAvailable");
  const nav: Array<[string, string, LucideIcon]> = [
    ["overview", t("report.nav.overview"), Eye],
    ["business", t("report.nav.business"), Building2],
    ["valuation", t("report.nav.valuation"), CircleDollarSign],
    ["risks", t("report.nav.risks"), ShieldAlert],
    ["monitoring", t("report.nav.monitoring"), Activity],
    ["thesis", t("report.nav.thesis"), BookOpen],
  ];

  useLayoutEffect(() => {
    if (!container.current) return;
    const media = gsap.matchMedia();
    const context = gsap.context(() => {
      media.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.timeline().from(".report-overview-item", { autoAlpha: 0, y: 16, duration: 0.28, stagger: 0.045, ease: "power2.out", clearProps: "all" });
        gsap.utils.toArray<HTMLElement>(".report-section").forEach((section) => {
          gsap.from(section, { autoAlpha: 0, y: 14, duration: 0.32, ease: "power2.out", clearProps: "all", scrollTrigger: { trigger: section, start: "top 88%", once: true } });
          const items = Array.from(section.querySelectorAll(".motion-item")).slice(0, 8);
          if (items.length) gsap.from(items, { autoAlpha: 0, y: 12, duration: 0.26, stagger: 0.035, ease: "power2.out", clearProps: "all", scrollTrigger: { trigger: section, start: "top 84%", once: true } });
        });
        gsap.utils.toArray<SVGGElement>(".valuation-marker").forEach((marker, index) => {
          const finalX = Number(marker.dataset.markerX ?? 350);
          gsap.from(marker, { x: 350 - finalX, autoAlpha: 0, duration: 0.32, delay: index * 0.035, ease: "power2.out", clearProps: "all", scrollTrigger: { trigger: marker.closest("svg"), start: "top 88%", once: true } });
        });
      });
    }, container);
    return () => { media.revert(); context.revert(); };
  }, []);

  useEffect(() => {
    const sections = ["overview", "business", "valuation", "risks", "monitoring", "thesis"].map((id) => document.getElementById(id)).filter((item): item is HTMLElement => Boolean(item));
    const observer = new IntersectionObserver((entries) => {
      const visible = entries.filter((entry) => entry.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (visible) setActiveChapter(visible.target.id);
    }, { rootMargin: "-22% 0px -62% 0px", threshold: [0, 0.25, 0.6] });
    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, []);

  function metricValue(metric: AnalysisReport["financialSnapshot"]["metrics"][number]) {
    if (metric.value === null) return unavailable;
    if (metric.unit === "%") return `${formatNumber(metric.value, language, { maximumFractionDigits: 2 })}%`;
    if (/^[A-Z]{3}$/.test(metric.unit)) return formatMoney(metric.value, metric.unit, language, unavailable);
    return `${formatNumber(metric.value, language, { maximumFractionDigits: 2 })} ${metric.unit}`;
  }

  return (
    <div ref={container}>
      <nav aria-label={t("report.chapters")} className="sticky top-16 z-40 -mx-4 overflow-x-auto border-y border-border bg-background/94 px-4 backdrop-blur-xl sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <div className="mx-auto flex min-h-14 max-w-7xl items-center gap-1">{nav.map(([id, label, Icon]) => <a key={id} href={`#${id}`} aria-current={activeChapter === id ? "location" : undefined} className={cn("relative inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", activeChapter === id ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground")}><Icon className="size-4" aria-hidden="true" /><span>{label}</span></a>)}</div>
      </nav>

      <section id="overview" className="scroll-mt-32 border-b border-border py-9 sm:py-12">
        <div className="report-overview-item flex flex-col justify-between gap-7 lg:flex-row lg:items-start">
          <div className="max-w-3xl">
            <div className="flex items-center gap-3"><span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-primary/10 font-mono font-semibold text-primary">{report.company.ticker.slice(0, 4)}</span><div><h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{report.company.name}</h1><p className="mt-1 text-sm text-muted-foreground"><span className="font-mono">{report.company.ticker}</span>{report.company.exchange ? ` · ${report.company.exchange}` : ""}{report.company.sector ? ` · ${report.company.sector}` : ""}</p></div></div>
            <div className="mt-7"><Badge variant={decisionVariant(report.conclusion.decision)} className="gap-1.5 px-3 py-1.5 text-sm"><DecisionIcon decision={report.conclusion.decision} className="size-4" />{t(translationKey("decision", report.conclusion.decision))}</Badge><p className="mt-4 text-2xl font-medium leading-9 tracking-tight">{report.conclusion.summary}</p><AnimatedDisclosure label={t("report.whyVerdict")} className="mt-4 max-w-2xl"><p className="leading-7 text-muted-foreground">{report.conclusion.confidence.rationale}</p><EvidenceLinks sourceIds={report.conclusion.confidence.sourceIds} /></AnimatedDisclosure></div>
          </div>
        </div>
        <div className="report-overview-item mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatTile icon={Gauge} label={t("report.confidence")} value={<span className="inline-flex items-center gap-2">{t(translationKey("level", report.conclusion.confidence.level))}{report.conclusion.confidence.score !== null && <Badge variant={assessmentVariant(report.conclusion.confidence.level)}>{formatNumber(report.conclusion.confidence.score, language)}</Badge>}</span>} />
          <StatTile icon={Terminal} label={t("report.provider")} value={titleCase(report.metadata.provider)} />
          <StatTile icon={CalendarDays} label={t("report.dataAsOf")} value={safeDate(report.metadata.dataAsOf, language)} />
          <StatTile icon={Languages} label={t("report.language")} value={languageConfig[report.metadata.language].label} />
          <StatTile icon={Banknote} label={t("report.marketPrice")} value={<MarketPriceValue report={report} quote={quote} language={language} unavailable={unavailable} t={t} />} mono />
          <StatTile icon={Landmark} label={t("report.baseValue")} value={formatMoney(report.valuation.baseValue, report.valuation.currency, language, unavailable)} mono />
          <StatTile icon={Target} label={t("report.entryPrice")} value={formatMoney(report.valuation.preferredEntryPrice, report.valuation.currency, language, unavailable)} mono />
          <StatTile icon={Scale} label={t("report.marginSafety")} value={margin === null ? unavailable : `${formatNumber(margin, language, { maximumFractionDigits: 1 })}%`} mono />
        </div>
      </section>

      <section id="business" className="report-section scroll-mt-32 py-10 sm:py-14">
        <SectionHeading eyebrow={t("report.businessEyebrow")} title={t("report.businessTitle")} icon={ChartNoAxesCombined} />
        <div className="grid gap-4 md:grid-cols-2"><InsightCard icon={Building2} title={t("report.businessQuality")} assessment={report.business.quality} /><InsightCard icon={ShieldCheck} title={t("report.moat")} assessment={report.business.moat.overall}><div className="mt-4"><Badge variant={assessmentVariant(report.business.moat.trend)}>{t(translationKey("trend", report.business.moat.trend))}</Badge><div className="mt-3 grid gap-3">{report.business.moat.components.map((component) => <div key={component.type} className="rounded-lg bg-background p-3"><div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-semibold">{component.type}</p><Badge variant={assessmentVariant(component.assessment.level)}>{t(translationKey("level", component.assessment.level))}</Badge></div><p className="mt-2 text-sm leading-6 text-muted-foreground">{component.assessment.rationale}</p><EvidenceLinks sourceIds={component.assessment.sourceIds} /></div>)}</div></div></InsightCard><InsightCard icon={UsersRound} title={t("report.management")} assessment={report.business.management} /><InsightCard icon={WalletCards} title={t("report.financialStrength")} assessment={report.business.financialStrength} /></div>
        <AnimatedDisclosure label={`${t("report.circle")} · ${t(translationKey("circle", report.circleOfCompetence.status))}`} className="motion-item mt-5"><p className="leading-7 text-muted-foreground">{report.circleOfCompetence.explanation}</p><div className="mt-3"><Badge variant={assessmentVariant(report.circleOfCompetence.confidence)}>{t(translationKey("level", report.circleOfCompetence.confidence))}</Badge></div><EvidenceLinks sourceIds={report.circleOfCompetence.sourceIds} /></AnimatedDisclosure>
        {report.financialSnapshot.metrics.length > 0 && <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{report.financialSnapshot.metrics.map((metric) => <div key={`${metric.label}-${metric.period}`} className="motion-item rounded-xl border border-border bg-card p-4"><div className="flex items-center gap-2 text-muted-foreground"><Activity className="size-4 text-primary" aria-hidden="true" /><p className="text-sm">{metric.label}</p></div><p className="mt-2 font-mono text-xl font-semibold">{metricValue(metric)}</p><p className="mt-1 text-xs text-muted-foreground">{metric.period}</p><EvidenceLinks sourceIds={metric.sourceIds} /></div>)}</div>}
      </section>

      <section id="valuation" className="report-section scroll-mt-32 border-y border-border py-10 sm:py-14">
        <SectionHeading eyebrow={t("report.valuationEyebrow")} title={t("report.valuationTitle")} icon={CircleDollarSign} />
        <Card><CardContent className="pt-5 sm:pt-6"><ValuationRange valuation={report.valuation} language={language} /></CardContent></Card>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><StatTile icon={Banknote} label={t("report.marketPrice")} value={<MarketPriceValue report={report} quote={quote} language={language} unavailable={unavailable} t={t} />} mono /><StatTile icon={Landmark} label={t("report.baseValue")} value={formatMoney(report.valuation.baseValue, report.valuation.currency, language, unavailable)} mono /><StatTile icon={Target} label={t("report.entryPrice")} value={formatMoney(report.valuation.preferredEntryPrice, report.valuation.currency, language, unavailable)} mono /><StatTile icon={Scale} label={t("report.marginSafety")} value={margin === null ? unavailable : `${formatNumber(margin, language, { maximumFractionDigits: 1 })}%`} mono /></div>
        <div className="mt-4 grid gap-3 md:grid-cols-2"><AnimatedDisclosure label={t("report.method")}><p className="leading-7 text-muted-foreground">{report.valuation.method}</p><EvidenceLinks sourceIds={report.valuation.sourceIds} /></AnimatedDisclosure>{report.valuation.assumptions.length > 0 && <AnimatedDisclosure label={t("report.valuationAssumptions")}><ul className="grid gap-2 text-sm text-muted-foreground">{report.valuation.assumptions.map((item) => <li key={item} className="rounded-lg bg-muted/60 px-3 py-2.5">{item}</li>)}</ul></AnimatedDisclosure>}</div>
        {priceWarning && <p role="alert" className="mt-4 flex gap-2 rounded-xl border border-warning/25 bg-warning/10 p-4 text-sm text-warning-foreground"><AlertTriangle className="size-5 shrink-0" aria-hidden="true" />{quote ? t("report.priceCorrected") : t("report.priceUnverifiedWarning")}</p>}
        {marginWarning && <p role="alert" className="mt-4 flex gap-2 rounded-xl border border-warning/25 bg-warning/10 p-4 text-sm text-warning-foreground"><AlertTriangle className="size-5 shrink-0" aria-hidden="true" />{t("report.marginWarning")}</p>}
      </section>

      <section id="risks" className="report-section scroll-mt-32 py-10 sm:py-14">
        <div className="grid gap-9 lg:grid-cols-2"><div className="min-w-0"><SectionHeading eyebrow={t("report.strengthsEyebrow")} title={t("report.strengthsTitle")} icon={BadgeCheck} /><div className="grid min-w-0 gap-3">{report.strengths.map((strength) => <StrengthRiskCard key={strength.title} {...strength} />)}</div></div><div className="min-w-0"><SectionHeading eyebrow={t("report.risksEyebrow")} title={t("report.risksTitle")} icon={ShieldAlert} /><div className="grid min-w-0 gap-3">{report.risks.map((risk) => <StrengthRiskCard key={risk.title} {...risk} />)}</div></div></div>
        <div className="mt-10"><SectionHeading eyebrow={t("report.assumptionsEyebrow")} title={t("report.assumptionsTitle")} icon={Target} /><div className="grid gap-3 md:grid-cols-2">{report.assumptions.map((assumption) => <div key={assumption.statement} className="motion-item rounded-xl border border-border bg-card p-4"><div className="flex items-start gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary"><Target className="size-4" aria-hidden="true" /></span><p className="flex-1 text-sm font-medium leading-6">{assumption.statement}</p><Badge variant={assessmentVariant(assumption.confidence)}>{t(translationKey("level", assumption.confidence))}</Badge></div><EvidenceLinks sourceIds={assumption.sourceIds} /></div>)}</div></div>
      </section>

      <section id="monitoring" className="report-section scroll-mt-32 border-y border-border py-10 sm:py-14">
        <SectionHeading eyebrow={t("report.monitoringEyebrow")} title={t("report.monitoringTitle")} icon={Eye} />
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">{report.monitoringIndicators.map((item) => <Card key={item.indicator} className="motion-item"><CardContent className="p-4"><div className="flex items-start gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Activity className="size-5" aria-hidden="true" /></span><div><p className="text-xs text-muted-foreground">{t("report.indicator")}</p><h3 className="mt-1 font-semibold leading-6">{item.indicator}</h3></div></div><p className="mt-4 flex items-center gap-2 text-sm text-muted-foreground"><CalendarDays className="size-4 text-primary" aria-hidden="true" /><span className="font-medium text-foreground">{t("report.cadence")}:</span> {item.cadence}</p><AnimatedDisclosure label={t("report.warningSignal")} className="mt-3 border-0 bg-destructive/5" buttonClassName="px-3"><p className="text-sm leading-6 text-muted-foreground">{item.warningSignal}</p><EvidenceLinks sourceIds={item.sourceIds} /></AnimatedDisclosure></CardContent></Card>)}</div>
        {report.sellTriggers.length > 0 && <div className="mt-7"><h3 className="flex items-center gap-2 font-semibold"><ShieldAlert className="size-5 text-destructive" aria-hidden="true" />{t("report.sellTriggers")}</h3><ul className="mt-3 grid gap-2 md:grid-cols-2">{report.sellTriggers.map((trigger) => <li key={trigger} className="motion-item flex gap-3 rounded-xl bg-destructive/5 px-4 py-3 text-sm leading-6"><AlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden="true" />{trigger}</li>)}</ul></div>}
      </section>

      <section id="thesis" className="report-section scroll-mt-32 py-10 sm:py-14">
        <SectionHeading eyebrow={t("report.thesisEyebrow")} title={t("report.thesisTitle")} icon={BookOpen} />
        <AnimatedDisclosure label={t("report.readThesis")}><div className="max-w-prose whitespace-pre-wrap leading-8 text-muted-foreground">{report.fullThesis}</div></AnimatedDisclosure>
        <AnimatedDisclosure label={t("report.sources", { count: report.sources.length })} className="mt-4" openEvent="valuelens:open-sources"><ol className="grid gap-3 text-sm">{report.sources.map((source) => <li id={`source-${source.id}`} key={source.id} className="scroll-mt-32 rounded-xl bg-muted/50 p-4"><div className="flex items-start gap-3"><span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary"><SourceIcon source={source} /></span><div className="min-w-0 flex-1"><div className="flex flex-wrap items-start justify-between gap-2"><span className="font-semibold leading-6">[{source.id}] {source.title}</span><Badge variant="outline">{source.kind === "web" ? t("report.sourceWeb") : t("report.sourceAttachment")}</Badge></div>{source.url ? <a href={source.url} target="_blank" rel="noreferrer" className="mt-1 inline-flex min-h-11 max-w-full items-center gap-1.5 break-all text-primary underline-offset-4 hover:underline">{source.url}<ExternalLink className="size-3.5 shrink-0" aria-hidden="true" /></a> : <p className="mt-2 text-muted-foreground">{source.attachmentName}</p>}<p className="mt-2 text-xs text-muted-foreground">{t("report.accessed", { date: safeDate(source.accessedAt, language) })}{source.publishedAt ? ` · ${t("report.published", { date: safeDate(source.publishedAt, language) })}` : ""}</p></div></div></li>)}</ol></AnimatedDisclosure>
      </section>
    </div>
  );
}
