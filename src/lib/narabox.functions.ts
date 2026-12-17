import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { NaraboxCard, NaraboxItem, NaraboxPage } from "./narabox";

const kind = z.enum(["movies", "tv-shows"]);
async function readNarabox(path: string) {
  const response = await fetch(`https://portal.naraboxtv.com/api/v1/${path}`, {
    headers: { Accept: "application/json" }, signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error("The Luganda catalog is temporarily unavailable. Please try again.");
  return response.json();
}

export const getNaraboxPage = createServerFn({ method: "GET" })
  .inputValidator(z.object({ kind, page: z.number().int().min(1).max(1000) }))
  .handler(async ({ data }): Promise<NaraboxPage> => {
    const result = await readNarabox(`${data.kind}?page=${data.page}&per_page=${data.kind === "movies" ? 50 : 18}&sort=latest&order=desc`);
    if (!Array.isArray(result.data) || !result.meta) throw new Error("The Luganda catalog returned an incomplete response.");
    return result;
  });

export const getNaraboxTitle = createServerFn({ method: "GET" })
  .inputValidator(z.object({ kind, id: z.string().regex(/^\d+$/) }))
  .handler(async ({ data }): Promise<NaraboxItem> => {
    const result = await readNarabox(`${data.kind}/${data.id}`);
    const item = result.data ?? result;
    if (!item.id || !item.title) throw new Error("This title is not available.");
    return item;
  });
type Raw = NaraboxItem & { videoUrl?: string | null; is_playable?: boolean };
const slim = (i: Raw): NaraboxCard => ({
  id: i.id, title: i.title, thumbnail: i.thumbnail, vj: i.vj, genre: i.genre ?? [],
  releaseDate: i.releaseDate, createdAt: i.createdAt ?? null,
});
const newest = (a: NaraboxCard, b: NaraboxCard) => (Date.parse(b.createdAt ?? "") || 0) - (Date.parse(a.createdAt ?? "") || 0);
type Catalog = { movies: NaraboxCard[]; shows: NaraboxCard[] };
let catalogCache: { at: number; value: Catalog } | null = null;
let catalogLoading: Promise<Catalog> | null = null;
let firstCache: { at: number; value: Catalog } | null = null;

const unique = (rows: Raw[]) => [...new Map(rows.map((r) => [r.id, r])).values()];
const toCatalog = (movies: Raw[], shows: Raw[]): Catalog => ({
  movies: unique(movies).filter((m) => !!m.videoUrl && m.is_playable !== false).map(slim).sort(newest),
  shows: unique(shows).filter((s) => s.is_playable !== false).map(slim).sort(newest),
});

async function readAll(kind: "movies" | "tv-shows") {
  const per = 500;
  const path = (page: number) => `${kind}?page=${page}&per_page=${per}&sort=latest&order=desc`;
  const first = await readNarabox(path(1));
  const last = Math.min(Number(first.meta?.last_page ?? 1), 20);
  const rest = await Promise.all(Array.from({ length: last - 1 }, (_, i) => readNarabox(path(i + 2))));
  return [first, ...rest].flatMap((r) => (Array.isArray(r.data) ? (r.data as Raw[]) : []));
}

/**
 * Every Narabox movie and series, newest first; movies without a video are dropped.
 * The whole list takes Narabox over ten seconds, so a remembered copy is served at once
 * and renewed behind the scenes.
 */
export async function loadNaraboxCatalog(): Promise<Catalog> {
  if (catalogCache && Date.now() - catalogCache.at < 5 * 60_000) return catalogCache.value;
  catalogLoading ??= Promise.all([readAll("movies"), readAll("tv-shows")])
    .then(([movies, shows]) => {
      const value = toCatalog(movies, shows);
      catalogCache = { at: Date.now(), value };
      return value;
    })
    .finally(() => { catalogLoading = null; });
  if (catalogCache) {
    catalogLoading.catch(() => undefined);
    return catalogCache.value;
  }
  return catalogLoading;
}

/** Only the newest titles: one small request per kind, so the page has posters in about a second. */
export async function loadNaraboxFirst(): Promise<Catalog> {
  if (catalogCache) return { movies: catalogCache.value.movies.slice(0, 48), shows: catalogCache.value.shows.slice(0, 30) };
  if (firstCache && Date.now() - firstCache.at < 2 * 60_000) return firstCache.value;
  const page = (kind: string, per: number) => readNarabox(`${kind}?page=1&per_page=${per}&sort=latest&order=desc`);
  const [movies, shows] = await Promise.all([page("movies", 48), page("tv-shows", 30)]);
  const rows = (r: { data?: unknown }) => (Array.isArray(r.data) ? (r.data as Raw[]) : []);
  const value = toCatalog(rows(movies), rows(shows));
  firstCache = { at: Date.now(), value };
  return value;
}
export const getNaraboxFirst = createServerFn({ method: "GET" }).handler(() => loadNaraboxFirst());
export const getNaraboxCatalog = createServerFn({ method: "GET" }).handler(() => loadNaraboxCatalog());

/** How many episodes of each series really have a video (series with none are hidden). */
export const getNaraboxShowAvailability = createServerFn({ method: "GET" })
  .inputValidator(z.object({ ids: z.array(z.number().int().positive()).max(30) }))
  .handler(async ({ data }) => {
    const out: Record<number, number> = {};
    await Promise.all(data.ids.map(async (id) => {
      try {
        const r = await readNarabox(`tv-shows/${id}`);
        const item = (r.data ?? r) as NaraboxItem;
        out[id] = (item.seasons ?? []).reduce((n, s) => n + s.episodes.filter((e) => !!e.videoUrl).length, 0);
      } catch { /* unknown: keep the series visible */ }
    }));
    return out;
  });
