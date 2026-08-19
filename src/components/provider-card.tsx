"use client";

import { CheckCircle2, CircleAlert, Terminal } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { ProviderHealth } from "@/lib/analysis-types";
import { titleCase } from "@/lib/utils";
import { useLocale } from "@/components/locale-provider";

export function ProviderCard({ health }: { health: ProviderHealth }) {
  const { t } = useLocale();
  return (
    <Card className="h-full">
      <CardContent className="flex h-full items-start gap-4 pt-5 sm:pt-6">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
          <Terminal className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold">{titleCase(health.provider)} CLI</p>
            <Badge variant={health.available ? "success" : "destructive"}>
              {health.available ? <CheckCircle2 className="mr-1 size-3.5" aria-hidden="true" /> : <CircleAlert className="mr-1 size-3.5" aria-hidden="true" />}
              {health.available ? t("providers.ready") : t("providers.unavailable")}
            </Badge>
          </div>
          <p className="mt-1 truncate font-mono text-xs text-muted-foreground">{health.version ?? t("providers.unavailable")}</p>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">{t("providers.researchNote")}</p>
          {health.error && <details className="mt-2 text-xs text-muted-foreground"><summary className="min-h-11 cursor-pointer py-3 font-semibold">{t("analysis.technicalDetails")}</summary><p className="break-words font-mono">{health.error}</p></details>}
        </div>
      </CardContent>
    </Card>
  );
}
