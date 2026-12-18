/**
 * Runtime-agnostic reads of the Luo/Luganda `media` collection over the
 * Firestore REST API. The Firebase JS SDK needs a browser-ish environment, so
 * SSR / server routes (link-preview metadata, sitemap) use this instead.
 * Every failure resolves to an empty result — metadata must never break a page.
 */
import { firestoreFields, listCollection } from "./firestore-rest";

export type LuoPublicTitle = {
  id: string;
  title: string;
  description: string | null;
  poster: string | null;
  language: "luo" | "luganda" | "teso";
  kind: "movie" | "series";
  updatedAt: string | null;
  vj: string | null;
  videoUrl: string | null;
  genre: string | null;
  year: number | null;
};
export type LuoRestEpisode = { season: number; episode: number; title: string | null; url: string };

type RestValue = Record<string, unknown>;

function val(v: RestValue | undefined): unknown {
  if (!v) return null;
  if ("stringValue" in v) return v['stringValue'];
  if ("integerValue" in v) return Number(v['integerValue']);
  if ("doubleValue" in v) return Number(v['doubleValue']);
  if ("booleanValue" in v) return v['booleanValue'];
  if ("timestampValue" in v) return v['timestampValue'];
  if ("nullValue" in v) return null;
  return null;
}

function str(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v.trim() : null;
}

function imageUrl(v: unknown): string | null {
  const value = str(v);
  if (!value) return null;
  if (value.startsWith("https://")) return value;
  if (value.startsWith("http://")) return `https://${value.slice(7)}`;
  return null;
}

function mapDoc(doc: { name?: string; fields?: Record<string, RestValue>; updateTime?: string }) {
  const f = doc.fields ?? {};
  const id = (doc.name ?? "").split("/").pop() ?? "";
  const published = val(f['published']) ?? val(f['is_published']) ?? true;
  const lang = (str(val(f['language'])) ?? "luo").toLowerCase();
  const kindRaw = (str(val(f['kind'])) ?? "movie").toLowerCase();
  const item: LuoPublicTitle = {
    id,
    title: str(val(f['title'])) ?? str(val(f['caption'])) ?? "Untitled",
    description: str(val(f['description'])),
    poster:
      imageUrl(val(f['poster_url'])) ??
      imageUrl(val(f['poster'])) ??
      imageUrl(val(f['thumbnail'])) ??
      imageUrl(val(f['backdrop_url'])),
    language: lang.startsWith("lug") ? "luganda" : lang.startsWith("tes") ? "teso" : "luo",
    kind: kindRaw === "series" ? "series" : "movie",
    updatedAt: str(val(f['created_at'])) ?? str(val(f['updated_at'])) ?? str(doc.updateTime),
    vj: str(val(f['vj'])) ?? str(val(f['actors'])),
    videoUrl: imageUrl(val(f['video_url'])) ?? imageUrl(val(f['stream_url'])) ?? imageUrl(val(f['url'])),
    genre: str(val(f['genre'])) ?? str(val(f['section'])),
    year: Number(val(f['year'])) || null,
  };
  return { item, published: published !== false };
}

let lastGoodTitles: LuoPublicTitle[] = [];

const fromRow = (row: Record<string, unknown>) =>
  mapDoc({ name: String(row["id"]), fields: firestoreFields(row) as Record<string, RestValue> });

/** All published uploaded titles, from the account project and the earlier one together. */
export async function restListTitles(): Promise<LuoPublicTitle[]> {
  try {
    const out = (await listCollection("media")).map(fromRow)
      .filter((entry) => entry.published && entry.item.id).map((entry) => entry.item);
    if (out.length) lastGoodTitles = out;
    return out.length ? out : lastGoodTitles;
  } catch {
    return lastGoodTitles; // metadata is best-effort
  }
}

/** A single title, for link-preview metadata. */
export async function restGetTitle(id: string): Promise<LuoPublicTitle | null> {
  try {
    const row = (await listCollection("media")).find((item) => item["id"] === id);
    return row ? fromRow(row).item : null;
  } catch {
    return null;
  }
}

/** Episodes for an uploaded Luo/Teso/Luganda series. */
export async function restListEpisodes(titleId: string): Promise<LuoRestEpisode[]> {
  try {
    return (await listCollection("episodes"))
      .filter((row) => row["title_id"] === titleId || row["media_id"] === titleId)
      .map((row) => ({ season: Number(row["season"]) || 1, episode: Number(row["episode"] ?? row["episode_number"]) || 1,
        title: str(row["name"]) ?? str(row["title"]), url: imageUrl(row["video_url"]) ?? imageUrl(row["url"]) ?? "" }))
      .filter((row) => !!row.url).sort((a, b) => a.season - b.season || a.episode - b.episode);
  } catch {
    return [];
  }
}
