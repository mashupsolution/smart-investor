import type { AnalysisReport } from "@/lib/report-schema";
import { formatMoney } from "@/lib/utils";
import { translate } from "@/lib/i18n";
import type { Language } from "@/lib/language";

type Valuation = AnalysisReport["valuation"];

export function ValuationRange({ valuation, language = "en" }: { valuation: Valuation; language?: Language }) {
  const t = translate.bind(null, language);
  const points = [valuation.bearValue, valuation.baseValue, valuation.bullValue, valuation.currentPrice, valuation.preferredEntryPrice].filter((value): value is number => value !== null);
  if (points.length < 2) return <p className="rounded-xl bg-muted p-4 text-sm text-muted-foreground">{t("report.rangeUnavailable")}</p>;
  const rawMin = Math.min(...points);
  const rawMax = Math.max(...points);
  const padding = Math.max((rawMax - rawMin) * 0.12, rawMax * 0.03, 1);
  const min = rawMin - padding;
  const max = rawMax + padding;
  const x = (value: number) => 44 + ((value - min) / (max - min)) * 612;
  const markers: Array<{ label: string; value: number | null; color: string }> = [
    { label: t("report.bear"), value: valuation.bearValue, color: "var(--destructive)" },
    { label: t("report.entry"), value: valuation.preferredEntryPrice, color: "var(--success)" },
    { label: t("report.base"), value: valuation.baseValue, color: "var(--primary)" },
    { label: t("report.bull"), value: valuation.bullValue, color: "var(--primary)" },
    { label: t("report.market"), value: valuation.currentPrice, color: "var(--warning)" },
  ];
  const available = markers.filter((marker): marker is { label: string; value: number; color: string } => marker.value !== null);
  return (
    <div>
      <svg viewBox="0 0 700 150" className="valuation-svg h-auto w-full overflow-visible" role="img" aria-label={`${t("report.rangeLabel")}. ${available.map(({ label, value }) => `${label} ${formatMoney(value, valuation.currency, language)}`).join(", ")}.`}>
        <line x1="44" y1="70" x2="656" y2="70" stroke="var(--border)" strokeWidth="10" strokeLinecap="round" />
        {valuation.bearValue !== null && valuation.bullValue !== null && <line x1={x(valuation.bearValue)} y1="70" x2={x(valuation.bullValue)} y2="70" stroke="var(--primary)" strokeOpacity="0.24" strokeWidth="10" strokeLinecap="round" />}
        {available.map(({ label, value, color }, index) => {
          const above = index % 2 === 0;
          return <g key={label} className="valuation-marker" data-marker-x={x(value)}><line x1={x(value)} y1={above ? 42 : 70} x2={x(value)} y2={above ? 70 : 98} stroke={color} strokeWidth="2" /><circle cx={x(value)} cy="70" r="7" fill={color} stroke="var(--card)" strokeWidth="3" /><text x={x(value)} y={above ? 28 : 118} textAnchor="middle" fill="var(--muted-foreground)" fontFamily="var(--font-noto-sans)" fontSize="12">{label}</text><text x={x(value)} y={above ? 13 : 136} textAnchor="middle" fill="var(--foreground)" fontFamily="var(--font-fira-code)" fontWeight="600" fontSize="12">{formatMoney(value, valuation.currency, language)}</text></g>;
        })}
      </svg>
      <div className="sr-only"><ul>{available.map(({ label, value }) => <li key={label}>{label}: {formatMoney(value, valuation.currency, language)}</li>)}</ul></div>
    </div>
  );
}
