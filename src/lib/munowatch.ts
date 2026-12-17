import type { MixedTitle } from "./narabox";

/** One Munowatch poster sent to the browser (no playback address). */
export type MunowatchCard = {
  id: number;
  title: string;
  poster: string | null;
  vj: string | null;
  genre: string[];
  /** Upload time in ms when Munowatch supplies one, else 0. */
  at: number;
  series: boolean;
};
export type MunowatchEpisode = { id: number; title: string; image: string | null; duration: string | null };
export type MunowatchTitle = {
  id: number;
  title: string;
  description: string;
  poster: string | null;
  genre: string[];
  vj: string | null;
  duration: string | null;
  language: string | null;
  release: string | null;
  episodes: MunowatchEpisode[];
  /** Only set when Munowatch allows this title to play for the partner account. */
  playbackUrl: string | null;
  locked: boolean;
  related: MunowatchCard[];
};
export type MunowatchCollection = { pipe: "p" | "g"; id: number; name: string };

type Raw = Record<string, unknown>;
const str = (v: unknown) => (typeof v === "string" ? v.trim() : typeof v === "number" ? String(v) : "");
const num = (v: unknown) => {
  const n = typeof v === "number" ? v : Number(str(v));
  return Number.isFinite(n) && n > 0 ? Math.trunc(n) : null;
};

/** Accepts http(s) only and upgrades http to https. */
export function httpsOnly(value: unknown): string | null {
  const raw = str(value);
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    url.protocol = "https:";
    return url.toString();
  } catch {
    return null;
  }
}

/** Munowatch times can be unix seconds, unix ms or a date string. */
export function parseMunowatchTime(value: unknown): number {
  const n = typeof value === "number" ? value : /^\d+$/.test(str(value)) ? Number(str(value)) : NaN;
  if (Number.isFinite(n) && n > 0) return n < 1e12 ? n * 1000 : n;
  const parsed = Date.parse(str(value).replace(" ", "T"));
  return Number.isFinite(parsed) ? parsed : 0;
}

/** Munowatch's own rule: subscribers play everything, everyone plays titles whose paid_for is "0". */
export function canPlayMunowatch(preview: { issubscriber?: unknown; paid_for?: unknown }) {
  const sub = preview.issubscriber;
  return sub === true || sub === 1 || sub === "1" || sub === "true" || str(preview.paid_for) === "0";
}

/** The numeric account id lives in the access token's `sub` claim. */
export function tokenSubject(token: string): number | null {
  const part = token.split(".")[1];
  if (!part) return null;
  try {
    const b64 = part.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(part.length / 4) * 4, "=");
    return num((JSON.parse(atob(b64)) as Raw)["sub"]);
  } catch {
    return null;
  }
}

function genres(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(str).filter(Boolean);
  return str(value).split(/[,/|]/).map((g) => g.trim()).filter(Boolean);
}

export function toMunowatchCard(raw: unknown): MunowatchCard | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Raw;
  const id = num(r["id"]);
  const title = str(r["title"] ?? r["video_title"]);
  if (!id || !title) return null;
  const type = str(r["type"]).toLowerCase();
  return {
    id,
    title,
    poster: httpsOnly(r["image"] ?? r["thumbnail"]),
    vj: str(r["vj"] ?? r["vjname"]) || null,
    genre: genres(r["genre"]),
    at: parseMunowatchTime(r["timestamp"]),
    series: type.includes("serie") || type === "tv" || (num(r["episodes"]) ?? 0) > 1,
  };
}

/** Removes repeats and puts the latest first (upload time, then newest id). */
export function sortMunowatchNewest(cards: MunowatchCard[]) {
  const byId = new Map<number, MunowatchCard>();
  for (const c of cards) {
    const prev = byId.get(c.id);
    byId.set(c.id, prev ? { ...prev, at: Math.max(prev.at, c.at), genre: prev.genre.length ? prev.genre : c.genre } : c);
  }
  return [...byId.values()].sort((a, b) => b.at - a.at || b.id - a.id);
}

export function munowatchToMixed(card: MunowatchCard): MixedTitle {
  return {
    key: `mw-${card.id}`, source: "munowatch", id: String(card.id), kind: card.series ? "series" : "movie",
    title: card.title, poster: card.poster, vj: card.vj, genre: card.genre, year: null, at: card.at,
  };
}

/**
 * Munowatch cards rarely carry upload times. Give each one the time of the
 * nearest newer dated title so newest-first ordering still holds when mixed.
 */
export function fillMunowatchTimes(sorted: MunowatchCard[], anchor = Date.now()): MunowatchCard[] {
  const newest = sorted.reduce((m, c) => Math.max(m, c.at), 0);
  let last = newest || anchor;
  return sorted.map((c, i) => {
    if (c.at) { last = c.at; return c; }
    return { ...c, at: last - (i + 1) };
  });
}

export function toMunowatchTitle(response: unknown): MunowatchTitle | null {
  const r = (response ?? {}) as Raw;
  const p = (r["preview"] ?? {}) as Raw;
  const id = num(p["id"]);
  const title = str(p["video_title"] ?? p["title"]);
  if (!id || !title) return null;
  const allowed = canPlayMunowatch(p);
  const items = Array.isArray(r["items"]) ? (r["items"] as Raw[]) : [];
  const rows = Array.isArray(r["dashboard"]) ? (r["dashboard"] as Raw[]) : [];
  const related = rows.flatMap((row) => (Array.isArray(row["movies"]) ? row["movies"] : []))
    .map(toMunowatchCard).filter((c): c is MunowatchCard => !!c && c.id !== id);
  return {
    id,
    title,
    description: str(p["description"]),
    poster: httpsOnly(p["thumbnail"]),
    genre: genres(p["genre"]),
    vj: str(p["vjname"]) || null,
    duration: str(p["duration"]) || null,
    language: str(p["lang_name"]) || null,
    release: str(p["vjrelease"]) || null,
    episodes: items.flatMap((e) => {
      const eid = num(e["id"]);
      return eid ? [{ id: eid, title: str(e["title"]), image: httpsOnly(e["image"] ?? e["image2"]), duration: str(e["duration"]) || null }] : [];
    }),
    playbackUrl: allowed ? httpsOnly(p["playingUrl"]) : null,
    locked: !allowed,
    related: sortMunowatchNewest(related).slice(0, 18),
  };
}
