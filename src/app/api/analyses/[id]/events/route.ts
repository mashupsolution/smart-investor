import { NextRequest } from "next/server";
import { terminalStatuses } from "@/lib/report-schema";
import { getAnalysis, getEvents } from "@/server/repository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const encoder = new TextEncoder();

export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const initial = await getAnalysis(id);
  if (!initial) return new Response("Analysis not found", { status: 404 });
  let cursor = Number(request.headers.get("last-event-id") || request.nextUrl.searchParams.get("after") || 0);

  const stream = new ReadableStream({
    async start(controller) {
      let open = true;
      request.signal.addEventListener("abort", () => {
        open = false;
        try { controller.close(); } catch { /* already closed */ }
      });
      controller.enqueue(encoder.encode("retry: 1000\n\n"));
      while (open) {
        const events = await getEvents(id, cursor);
        for (const event of events) {
          cursor = event.id;
          controller.enqueue(encoder.encode(`id: ${event.id}\ndata: ${JSON.stringify(event)}\n\n`));
        }
        const record = await getAnalysis(id);
        if (!record || terminalStatuses.includes(record.status)) {
          controller.enqueue(encoder.encode(`event: done\ndata: ${JSON.stringify({ status: record?.status ?? "deleted" })}\n\n`));
          controller.close();
          return;
        }
        await new Promise((resolve) => setTimeout(resolve, 750));
      }
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
