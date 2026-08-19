"use client";

import Link from "next/link";
import { ArrowRight, Clock3, History } from "lucide-react";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import type { AnalysisRecord } from "@/lib/analysis-types";
import { formatDate, titleCase } from "@/lib/utils";
import { useLocale } from "@/components/locale-provider";
import { languageConfig } from "@/lib/language";
import { Languages } from "lucide-react";

export function HistoryList({ analyses }: { analyses: AnalysisRecord[] }) {
  const { language, t } = useLocale();
  if (!analyses.length) {
    return (
      <Card className="grid min-h-72 place-items-center border-dashed p-8 text-center">
        <div className="max-w-md">
          <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary">
            <History className="size-6" aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-xl font-semibold">{t("history.emptyTitle")}</h2>
          <p className="mt-2 leading-7 text-muted-foreground">{t("history.emptyDescription")}</p>
        </div>
      </Card>
    );
  }
  return (
    <div className="grid gap-3">
      {analyses.map((analysis) => (
        <Link
          key={analysis.id}
          href={`/analyses/${analysis.id}`}
          className="group rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Card className="flex min-h-24 items-center gap-4 p-4 transition-[border-color,box-shadow] duration-200 group-hover:border-primary/35 group-hover:shadow-md sm:p-5">
            <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-primary/10 font-mono text-sm font-semibold text-primary">
              {analysis.ticker.slice(0, 4)}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="truncate font-semibold">{analysis.companyName || analysis.ticker}</h3>
                <StatusBadge status={analysis.status} />
                <Badge variant="outline">{titleCase(analysis.provider)}</Badge>
                <Badge variant="outline"><Languages className="mr-1 size-3" aria-hidden="true" />{languageConfig[analysis.language].shortLabel}</Badge>
              </div>
              <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
                <Clock3 className="size-3.5" aria-hidden="true" /> {formatDate(analysis.createdAt, language)}
                {analysis.report ? ` · ${t(`decision.${analysis.report.conclusion.decision}`)}` : ""}
              </p>
            </div>
            <ArrowRight className="size-5 shrink-0 text-muted-foreground transition-transform duration-200 group-hover:translate-x-1 group-hover:text-primary motion-reduce:transition-none" aria-hidden="true" />
          </Card>
        </Link>
      ))}
    </div>
  );
}
