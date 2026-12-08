import { getAuthUser } from "@/lib/auth-helpers";
import { subscribeState, subscribeCommands } from "@/lib/media-events";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  const user = await getAuthUser();
  if (!user) {
    return new Response("Unauthorized", { status: 401 });
  }

  const url = new URL(request.url);
  const channel = url.searchParams.get("channel") ?? "state";

  let unsubscribe: (() => void) | null = null;

  const stream = new ReadableStream({
    start(controller) {
      const encoder = new TextEncoder();

      // Send initial keepalive
      controller.enqueue(encoder.encode(": connected\n\n"));

      if (channel === "commands") {
        unsubscribe = subscribeCommands(user.id, controller);
      } else {
        unsubscribe = subscribeState(user.id, controller);

        // Send current state from DB as initial payload
        prisma.user
          .findUnique({ where: { id: user.id }, select: { mediaState: true } })
          .then((u) => {
            if (!u?.mediaState) return;
            try {
              const state = JSON.parse(u.mediaState);
              const age = Date.now() - (state.ts ?? 0);
              if (age < 60000) {
                const payload = `event: media-state\ndata: ${JSON.stringify(state)}\n\n`;
                controller.enqueue(encoder.encode(payload));
              }
            } catch {}
          })
          .catch(() => {});
      }

      // Keepalive every 30s to prevent connection timeout
      const keepalive = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(": ping\n\n"));
        } catch {
          clearInterval(keepalive);
        }
      }, 30000);

      // Clean up on abort
      request.signal.addEventListener("abort", () => {
        clearInterval(keepalive);
        if (unsubscribe) unsubscribe();
        try { controller.close(); } catch {}
      });
    },
    cancel() {
      if (unsubscribe) unsubscribe();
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
