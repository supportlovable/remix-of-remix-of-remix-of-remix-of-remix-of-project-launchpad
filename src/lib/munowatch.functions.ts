import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { sortMunowatchNewest, toMunowatchCard, toMunowatchTitle, type MunowatchCard, type MunowatchCollection, type MunowatchTitle } from "./munowatch";

type Raw = Record<string, unknown>;
const list = (v: unknown): Raw[] => (Array.isArray(v) ? (v as Raw[]) : []);
const cards = (v: unknown) => list(v).map(toMunowatchCard).filter((c): c is MunowatchCard => !!c);

const seedCache: { at: number; value: { configured: boolean; cards: MunowatchCard[]; collections: MunowatchCollection[] } | null } = { at: 0, value: null };
const collectionCache = new Map<string, { at: number; value: MunowatchCard[] }>();
const TTL = 10 * 60_000;

/** Home rows plus the list of collections the browser pages through to load every title. */
export const getMunowatchSeeds = createServerFn({ method: "GET" }).handler(async () => {
  const { munoGet, MunowatchUnavailable } = await import("./munowatch.server");
  if (seedCache.value && Date.now() - seedCache.at < TTL) return seedCache.value;
  try {
    const [dash, genreList] = await Promise.all([
      munoGet((uid) => `protected/dashboard/v2/${uid}`) as Promise<Raw>,
      munoGet(() => "protected/browse/genre").catch(() => []),
    ]);
    const rows = list(dash?.["dashboard"]);
    const collections: MunowatchCollection[] = [
      ...rows.flatMap((r) => (Number(r["id"]) > 0 ? [{ pipe: "p" as const, id: Number(r["id"]), name: String(r["category"] ?? "") }] : [])),
      ...list(genreList).flatMap((g) => (Number(g["id"]) > 0 ? [{ pipe: "g" as const, id: Number(g["id"]), name: String(g["name"] ?? "") }] : [])),
    ];
    const value = { configured: true, cards: sortMunowatchNewest(rows.flatMap((r) => cards(r["movies"]))), collections };
    seedCache.at = Date.now();
    seedCache.value = value;
    return value;
  } catch (error) {
    if (error instanceof MunowatchUnavailable && error.message.includes("not configured")) return { configured: false, cards: [], collections: [] };
    if (seedCache.value) return seedCache.value;
    throw new Error("Munowatch movies are temporarily unavailable.");
  }
});

/** Every title in one collection, paging by last id until an empty or repeated page. */
export const getMunowatchCollection = createServerFn({ method: "GET" })
  .inputValidator(z.object({ pipe: z.enum(["p", "g"]), id: z.number().int().positive() }))
  .handler(async ({ data }) => {
    const { munoGet } = await import("./munowatch.server");
    const key = `${data.pipe}-${data.id}`;
    const hit = collectionCache.get(key);
    if (hit && Date.now() - hit.at < TTL) return hit.value;
    const out: MunowatchCard[] = [];
    const seen = new Set<number>();
    let lid = 0;
    try {
      for (let page = 0; page < 40; page++) {
        const batch = cards(await munoGet((uid) => `protected/shows/${data.pipe}/${data.id}/${uid}/${lid}`));
        const fresh = batch.filter((c) => !seen.has(c.id));
        if (!fresh.length) break;
        for (const c of fresh) { seen.add(c.id); out.push(c); }
        const next = batch[batch.length - 1]?.id ?? 0;
        if (!next || next === lid) break;
        lid = next;
      }
    } catch {
      if (hit) return hit.value;
      if (!out.length) throw new Error("This Munowatch collection is temporarily unavailable.");
    }
    collectionCache.set(key, { at: Date.now(), value: out });
    return out;
  });

export const getMunowatchTitle = createServerFn({ method: "GET" })
  .inputValidator(z.object({ id: z.string().regex(/^\d{1,12}$/) }))
  .handler(async ({ data }): Promise<MunowatchTitle> => {
    const { munoGet } = await import("./munowatch.server");
    let response: unknown;
    try {
      response = await munoGet((uid) => `protected/preview/v2/${data.id}/${uid}`);
    } catch {
      throw new Error("This Munowatch title is temporarily unavailable.");
    }
    const title = toMunowatchTitle(response);
    if (!title) throw new Error("This title is not available.");
    return title;
  });
