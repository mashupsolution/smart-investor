"use client";

import { Badge } from "@/components/ui/badge";
import type { AnalysisStatus } from "@/lib/report-schema";
import { useLocale } from "@/components/locale-provider";

export function StatusBadge({ status }: { status: AnalysisStatus }) {
  const { t } = useLocale();
  const variant = status === "completed" ? "success" : status === "failed" || status === "interrupted" ? "destructive" : status === "cancelled" ? "secondary" : "warning";
  return <Badge variant={variant}>{t(`status.${status}`)}</Badge>;
}
