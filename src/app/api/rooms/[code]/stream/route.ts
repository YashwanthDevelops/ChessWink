import { getRoom, normalizeCode, subscribeRoom, toPublicSnapshot } from "@/lib/roomStore";
import { corsHeaders, corsPreflight } from "@/lib/cors";

export const dynamic = "force-dynamic";

const MAX_PER_ROOM = 20;
const MAX_TOTAL = 200;
const activeByRoom = new Map<string, number>();
let activeTotal = 0;

export function OPTIONS(req: Request) {
  return corsPreflight(req);
}

export async function GET(
  req: Request,
  context: { params: Promise<{ code: string }> },
) {
  const headers = corsHeaders(req);
  const { code: rawCode } = await context.params;
  const code = normalizeCode(rawCode);
  const room = getRoom(code);
  if (!room) {
    return new Response("Room not found", {
      status: 404,
      headers,
    });
  }

  const roomCount = activeByRoom.get(code) ?? 0;
  if (roomCount >= MAX_PER_ROOM || activeTotal >= MAX_TOTAL) {
    return new Response("Too many live connections", {
      status: 429,
      headers,
    });
  }

  const encoder = new TextEncoder();
  let cleanup = () => {};

  const stream = new ReadableStream({
    start(controller) {
      let closed = false;
      activeByRoom.set(code, (activeByRoom.get(code) ?? 0) + 1);
      activeTotal++;

      let unsubscribe = () => {};
      let keepAlive: ReturnType<typeof setInterval> | undefined;

      cleanup = () => {
        if (closed) return;
        closed = true;
        if (keepAlive) {
          clearInterval(keepAlive);
          keepAlive = undefined;
        }
        unsubscribe();
        activeTotal = Math.max(0, activeTotal - 1);
        const cur = (activeByRoom.get(code) ?? 1) - 1;
        if (cur <= 0) activeByRoom.delete(code);
        else activeByRoom.set(code, cur);
        try {
          controller.close();
        } catch {
          // stream already closed
        }
      };

      if (req.signal.aborted) {
        cleanup();
        return;
      }

      const send = (payload: unknown) => {
        if (closed) return;
        try {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(payload)}\n\n`),
          );
        } catch {
          cleanup();
        }
      };

      send(toPublicSnapshot(room));
      unsubscribe = subscribeRoom(code, (snapshot) => {
        send(snapshot);
      });

      keepAlive = setInterval(() => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(": keepalive\n\n"));
        } catch {
          cleanup();
        }
      }, 15000);

      req.signal.addEventListener("abort", cleanup, { once: true });
    },
    cancel() {
      cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
      ...headers,
    },
  });
}
