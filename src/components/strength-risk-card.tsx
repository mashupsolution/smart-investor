"use client";

import { CheckCircle2, ShieldAlert } from "lucide-react";
import { AnimatedDisclosure } from "@/components/animated-disclosure";
import { EvidenceLinks } from "@/components/evidence-links";
import { useLocale } from "@/components/locale-provider";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { translationKey } from "@/lib/i18n";
import { cn } from "@/lib/utils";

function assessmentVariant(level: string) {
  if (["exceptional", "strong", "high", "improving"].includes(level)) return "success" as const;
  if (["weak", "very_weak", "low", "eroding"].includes(level)) return "destructive" as const;
  return "warning" as const;
}

export function StrengthRiskCard({ title, explanation, sourceIds, severity }: { title: string; explanation: string; sourceIds: string[]; severity?: "high" | "medium" | "low" }) {
  const { t } = useLocale();
  const Icon = severity ? ShieldAlert : CheckCircle2;
  return (
    <Card className="motion-item overflow-hidden" data-strength-risk-card={severity ? "risk" : "strength"}>
      <CardContent className="p-4">
        <div className="grid grid-cols-[2.5rem_minmax(0,1fr)] items-start gap-x-3 gap-y-2 sm:grid-cols-[2.5rem_minmax(0,1fr)_auto] mt-3">
          <span data-card-icon className={cn("row-span-2 grid size-10 shrink-0 place-items-center rounded-xl", severity ? "bg-destructive/10 text-destructive" : "bg-success/10 text-success")}><Icon className="size-5" aria-hidden="true" /></span>
          <h3 data-card-title className="col-start-2 min-w-0 break-words font-semibold leading-6">{title}</h3>
          {severity && <Badge data-severity variant={assessmentVariant(severity)} className="col-start-2 w-fit sm:col-start-3 sm:row-start-1 sm:justify-self-end">{t(translationKey("level", severity))}</Badge>}
        </div>
        <AnimatedDisclosure label={t("report.viewRationale")} className="mt-4 border-0 bg-muted/45" buttonClassName="px-3">
          <p className="text-sm leading-6 text-muted-foreground">{explanation}</p><EvidenceLinks sourceIds={sourceIds} />
        </AnimatedDisclosure>
      </CardContent>
    </Card>
  );
}
