import { createFileRoute } from "@tanstack/react-router";

const cors = { "access-control-allow-origin": "*" };

/** Edge cache (Cloudflare) keeps the last good list across restarts and quota days. */
function edgeCache(): Cache | null {
  const c = (globalThis as unknown as { caches?: { default?: Cache } }).caches;
  return c?.default ?? null;
}

/**
 * Movies and episodes uploaded before the move to the new Firebase project.
 * The earlier project is read here, once for many visitors, instead of by
 * every browser: its daily read limit is small and its list no longer changes.
 */
export const Route = createFileRoute("/api/public/library")({
  server: { handlers: { GET: async ({ request }) => {
    const name = new URL(request.url).searchParams.get("c");
    if (name !== "media" && name !== "episodes") {
      return Response.json({ error: "Unknown list" }, { status: 400, headers: cors });
    }
    const cache = edgeCache();
    const cacheKey = new Request(`https://movie-max.site/__library_cache/${name}`);
    try {
      const { listEarlierLibrary } = await import("@/lib/firestore-rest");
      const rows = await listEarlierLibrary(name);
      if (cache && rows.length) {
        await cache.put(cacheKey, Response.json({ rows }, { headers: { "cache-control": "public, max-age=2592000" } })).catch(() => {});
      }
      return Response.json({ rows }, { headers: { ...cors, "cache-control": "public, max-age=600, s-maxage=3600, stale-while-revalidate=86400" } });
    } catch {
      const hit = cache ? await cache.match(cacheKey).catch(() => null) : null;
      const body = hit ? await hit.json().catch(() => null) as { rows?: unknown[] } | null : null;
      if (body?.rows?.length) return Response.json({ rows: body.rows, stale: true }, { headers: { ...cors, "cache-control": "public, max-age=120" } });
      return Response.json({ error: "The earlier library cannot be read right now.", rows: [] }, { status: 503, headers: { ...cors, "cache-control": "no-store" } });
    }
  } } },
});
