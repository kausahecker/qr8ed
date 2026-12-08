import { getAuthUser } from "@/lib/auth-helpers";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(request: Request) {
  const user = await getAuthUser();
  if (!user) {
    return new Response("Unauthorized", { status: 401 });
  }

  const url = new URL(request.url);
  const channel = url.searchParams.get("channel") ?? "state";

  const stream = new ReadableStream({
    start(controller) {
      const encoder = new TextEncoder();
      let lastStateTs = 0;
      let lastCommandStr = "";
      let closed = false;

      controller.enqueue(encoder.encode(": connected\n\n"));

      const poll = async () => {
        if (closed) return;
        try {
          const u = await prisma.user.findUnique({
            where: { id: user.id },
            select: { mediaState: true, mediaCommand: true },
          });

          if (channel === "state" || channel === "both") {
            if (u?.mediaState) {
              try {
                const state = JSON.parse(u.mediaState);
                const ts = state.ts ?? 0;
                const age = Date.now() - ts;
                if (ts > lastStateTs && age < 60000) {
                  lastStateTs = ts;
                  const payload = `event: media-state\ndata: ${JSON.stringify(state)}\n\n`;
                  controller.enqueue(encoder.encode(payload));
                }
              } catch {}
            }
          }

          if (channel === "commands" || channel === "both") {
            if (u?.mediaCommand && u.mediaCommand !== lastCommandStr) {
              lastCommandStr = u.mediaCommand;
              const parts = u.mediaCommand.split(":");
              const action = parts[0];
              const hasValue = (action === "volume" || action === "seek") && parts.length >= 3;
              const value = hasValue ? Number(parts[1]) : undefined;
              const cmdTs = hasValue ? Number(parts[2]) : Number(parts[1]);
              const age = Date.now() - cmdTs;
              if (age < 10000) {
                const cmd = { action, value, ts: cmdTs };
                const payload = `event: media-command\ndata: ${JSON.stringify(cmd)}\n\n`;
                controller.enqueue(encoder.encode(payload));
              }
            }
          }
        } catch {}
      };

      // Poll DB every 500ms for near-real-time updates
      const interval = setInterval(poll, 500);

      // Initial fetch
      poll();

      // Keepalive every 15s
      const keepalive = setInterval(() => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(": ping\n\n"));
        } catch {
          closed = true;
          clearInterval(interval);
          clearInterval(keepalive);
        }
      }, 15000);

      request.signal.addEventListener("abort", () => {
        closed = true;
        clearInterval(interval);
        clearInterval(keepalive);
        try { controller.close(); } catch {}
      });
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
