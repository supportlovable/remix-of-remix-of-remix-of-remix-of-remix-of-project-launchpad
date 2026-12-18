/**
 * Firestore access over the public REST endpoint, for server routes and
 * shared helpers (no Firebase SDK session needed). Converts typed Firestore
 * values to JSON and back.
 */
import { ACCOUNT_KEY, ACCOUNT_REST, LIBRARY_KEY, LIBRARY_REST, isMovieCollection, mergeLibraryRows } from "./firebase-projects";

export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

type FsValue = {
  stringValue?: string; integerValue?: string; doubleValue?: number; booleanValue?: boolean;
  timestampValue?: string; nullValue?: null; arrayValue?: { values?: FsValue[] };
  mapValue?: { fields?: Record<string, FsValue> };
};

export function fromFirestoreValue(v: FsValue | undefined): unknown {
  if (!v) return null;
  if ("stringValue" in v) return v.stringValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return Number(v.doubleValue);
  if ("booleanValue" in v) return v.booleanValue;
  if ("timestampValue" in v) return v.timestampValue;
  if ("nullValue" in v) return null;
  if ("arrayValue" in v) {
    const values = v.arrayValue?.values ?? [];
    return values.map(fromFirestoreValue);
  }
  if ("mapValue" in v) return fromFirestoreFields(v.mapValue?.fields);
  return null;
}

export function fromFirestoreFields(fields: Record<string, FsValue> | undefined) {
  const out: Record<string, unknown> = {};
  for (const [k, val] of Object.entries(fields ?? {})) out[k] = fromFirestoreValue(val);
  return out;
}

export function firestoreValue(value: unknown): Record<string, unknown> {
  if (value == null) return { nullValue: null };
  if (typeof value === "boolean") return { booleanValue: value };
  if (typeof value === "number") return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value };
  if (Array.isArray(value)) return { arrayValue: { values: value.map(firestoreValue) } };
  if (typeof value === "object") return { mapValue: { fields: firestoreFields(value as Record<string, unknown>) } };
  return { stringValue: String(value) };
}

export function firestoreFields(row: Record<string, unknown>): Record<string, Record<string, unknown>> {
  return Object.fromEntries(Object.entries(row).map(([key, value]) => [key, firestoreValue(value)]));
}

type Rows = Record<string, unknown>[];
const cache = new Map<string, { at: number; rows: Rows }>();
const ACCOUNT_TTL = 5 * 60_000;
/** The earlier project no longer changes, and its daily read limit is small. */
const LIBRARY_TTL = 60 * 60_000;

async function readCollection(base: string, key: string, name: string, ttl: number, maxPages: number): Promise<Rows> {
  const cacheKey = `${base}/${name}`;
  const hit = cache.get(cacheKey);
  if (hit && Date.now() - hit.at < ttl) return hit.rows;
  const rows: Rows = [];
  let token = "";
  try {
    for (let i = 0; i < maxPages; i++) {
      const url = `${base}/${name}?key=${key}&pageSize=300${token ? `&pageToken=${encodeURIComponent(token)}` : ""}`;
      const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
      if (!res.ok) throw new Error(`Library unavailable (${res.status})`);
      const json = (await res.json()) as {
        documents?: { name: string; fields?: Record<string, FsValue> }[];
        nextPageToken?: string;
      };
      for (const d of json.documents ?? []) {
        rows.push({ ...fromFirestoreFields(d.fields), id: d.name.split("/").pop() });
      }
      if (!json.nextPageToken) break;
      token = json.nextPageToken;
    }
  } catch (e) {
    if (hit) return hit.rows; // serve the last good copy when Firestore is out of quota
    throw e;
  }
  cache.set(cacheKey, { at: Date.now(), rows });
  return rows;
}

/** Movies and episodes uploaded before the move, straight from the earlier project. */
export function listEarlierLibrary(name: "media" | "episodes", maxPages = 40): Promise<Rows> {
  return readCollection(LIBRARY_REST, LIBRARY_KEY, name, LIBRARY_TTL, maxPages);
}

/**
 * Every document in a collection of the account project. Uploaded movies and
 * episodes also include the earlier project's rows; when one project cannot be
 * read the other still shows, and only both failing is an error.
 */
export async function listCollection(name: string, maxPages = 20): Promise<Rows> {
  if (!isMovieCollection(name)) return readCollection(ACCOUNT_REST, ACCOUNT_KEY, name, ACCOUNT_TTL, maxPages);
  const [current, earlier] = await Promise.allSettled([
    readCollection(ACCOUNT_REST, ACCOUNT_KEY, name, ACCOUNT_TTL, maxPages),
    listEarlierLibrary(name),
  ]);
  if (current.status === "rejected" && earlier.status === "rejected") throw current.reason;
  return mergeLibraryRows(
    current.status === "fulfilled" ? current.value : [],
    earlier.status === "fulfilled" ? earlier.value : [],
  );
}
