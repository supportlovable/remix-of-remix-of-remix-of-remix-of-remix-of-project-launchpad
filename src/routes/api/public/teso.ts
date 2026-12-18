import { createFileRoute } from "@tanstack/react-router";

// Server-side pass-through for the public Teso catalogue (read-only actions).
const ACTIONS = new Set(["featured", "latest", "trending", "recommendations", "list", "search", "detail", "seasons", "vjs"]);

const HEADERS = {
  accept: "application/json, text/plain, */*",
  "accept-language": "en-US,en;q=0.9",
  "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
};
const cache = new Map<string, { body: string; until: number }>();
// Teso blocks bursts from one address, so at most two requests go out at a time.
let busy = 0;
const waiting: Array<() => void> = [];
async function gently<T>(run: () => Promise<T>): Promise<T> {
  if (busy >= 2) await new Promise<void>((go) => waiting.push(go));
  else busy++;
  try {
    return await run();
  } finally {
    const next = waiting.shift();
    if (next) next();
    else busy--;
  }
}
const reply = (body: string) =>
  new Response(body, { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=120" } });

export const Route = createFileRoute("/api/public/teso")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const params = new URL(request.url).searchParams;
        if (!ACTIONS.has(params.get("action") ?? "")) return Response.json({ success: false, message: "Unknown action" }, { status: 400 });
        const key = params.toString();
        const hit = cache.get(key);
        if (hit && hit.until > Date.now()) return reply(hit.body);
        try {
          // Teso's firewall refuses some requests at random (403), so ask again before giving up.
          for (let attempt = 0; attempt < 3; attempt++) {
            const res = await gently(() => fetch(`https://test.tesomovies.com/api/movies.php?${params}`, { headers: HEADERS, signal: AbortSignal.timeout(8000) }).catch(() => null));
            const body = res?.ok ? await res.text() : "";
            if (body.includes('"success":true')) {
              if (cache.size > 300) cache.clear();
              cache.set(key, { body, until: Date.now() + 300_000 });
              return reply(body);
            }
            await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
          }
          // 502 tells the page to ask Teso directly; the last good answer is better than nothing.
          if (hit) return reply(hit.body);
          return Response.json({ success: false, message: "We couldn't reach Teso Movies" }, { status: 502, headers: { "cache-control": "no-store" } });
        } catch {
          return Response.json({ success: false, message: "We couldn't reach Teso Movies" }, { status: 502 });
        }
      },
    },
  },
});
