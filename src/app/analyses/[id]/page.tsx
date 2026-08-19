import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { AnalysisView } from "@/components/analysis-view";
import { getRequestLanguage } from "@/lib/i18n-server";
import { getAnalysis } from "@/server/repository";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const analysis = await getAnalysis(id);
  const language = await getRequestLanguage();
  return { title: analysis ? `${analysis.ticker} · ${language === "vi" ? "Phân tích" : "Analysis"}` : language === "vi" ? "Phân tích" : "Analysis" };
}

export default async function AnalysisPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const analysis = await getAnalysis(id);
  if (!analysis) notFound();
  return <AnalysisView initialAnalysis={analysis} />;
}
