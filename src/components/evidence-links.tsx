"use client";

import { Link2 } from "lucide-react";
import { useLocale } from "@/components/locale-provider";

export function EvidenceLinks({ sourceIds }: { sourceIds: string[] }) {
  const { t } = useLocale();
  if (sourceIds.length === 0) return null;
  return (
    <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
      <span className="inline-flex items-center gap-1 text-muted-foreground"><Link2 className="size-3.5" aria-hidden="true" />{t("report.evidence")}</span>
      {sourceIds.map((id) => <a key={id} href={`#source-${id}`} onClick={(event) => { event.preventDefault(); window.dispatchEvent(new Event("valuelens:open-sources")); window.setTimeout(() => document.getElementById(`source-${id}`)?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" }), 280); }} className="inline-flex min-h-11 items-center rounded-lg px-2 font-mono font-semibold text-primary underline-offset-4 hover:underline">[{id}]</a>)}
    </div>
  );
}
