import { NextResponse } from "next/server";
import { providerHealth } from "@/server/providers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const providers = await Promise.all([providerHealth("codex"), providerHealth("claude"), providerHealth("gemini")]);
  return NextResponse.json({ providers }, { headers: { "Cache-Control": "no-store" } });
}
