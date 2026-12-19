/**
 * Admin control of the content API: master on/off switch, site whitelist,
 * admin-created keys and the list of sites seen calling the API.
 * Stored as `api-*` records in the account project (owner "system"), read
 * through short in-memory caches so API calls stay cheap on the read quota.
 */
import { getRecord, prefixRecords, putRecord } from "./record-store.server";
import { parseSites, UNKNOWN_SITE } from "./api-sites";

const OWNER = "system";
const CONTROL_ID = "api-control:main";
const TTL = 30_000;

export type ApiControl = { enabled: boolean; sites: string[]; legacy: boolean };
const DEFAULT: ApiControl = { enabled: true, sites: [], legacy: true };

let control: { at: number; value: ApiControl } | null = null;

/** Current settings; `undefined` when they cannot be read and were never read before. */
export async function loadApiControl(fresh = false): Promise<ApiControl | undefined> {
  if (!fresh && control && Date.now() - control.at < TTL) return control.value;
  try {
    const row = await getRecord(CONTROL_ID);
    const value: ApiControl = row
      ? { enabled: row.data["enabled"] !== false, sites: parseSites(row.data["sites"]), legacy: row.data["legacy"] !== false }
      : DEFAULT;
    control = { at: Date.now(), value };
    return value;
  } catch {
    return control?.value;
  }
}

export async function saveApiControl(patch: Partial<ApiControl>, by: string): Promise<ApiControl> {
  const current = await loadApiControl(true);
  if (!current) throw new Error("API settings can't be read right now. Please try again shortly.");
  const next = { ...current, ...patch };
  await putRecord(CONTROL_ID, OWNER, { enabled: next.enabled, legacy: next.legacy, sites: next.sites.join(","), updated_at: new Date().toISOString(), updated_by: by });
  control = { at: Date.now(), value: next };
  return next;
}

/* ---------------- admin-created keys ---------------- */

export type AdminKey = { hash: string; name: string; last4: string; active: boolean; created_at: string };
const keyId = (hash: string) => `api-admin-key:${hash}`;
const keyCache = new Map<string, { at: number; key: AdminKey | null }>();

const toKey = (id: string, data: Record<string, unknown>): AdminKey => ({
  hash: id.replace("api-admin-key:", ""),
  name: String(data["name"] ?? "API key"),
  last4: String(data["last4"] ?? ""),
  active: data["active"] !== false,
  created_at: String(data["created_at"] ?? ""),
});

/** The key's record, `null` when there is none, `undefined` when it can't be checked. */
export async function adminKey(hash: string): Promise<AdminKey | null | undefined> {
  const hit = keyCache.get(hash);
  if (hit && Date.now() - hit.at < TTL) return hit.key;
  try {
    const row = await getRecord(keyId(hash));
    const key = row ? toKey(row.id, row.data) : null;
    keyCache.set(hash, { at: Date.now(), key });
    return key;
  } catch {
    return hit ? hit.key : undefined;
  }
}

export async function listAdminKeys(): Promise<AdminKey[]> {
  const rows = await prefixRecords("api-admin-key:");
  return rows.map((r) => toKey(r.id, r.data)).sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export async function saveAdminKey(key: AdminKey, by: string) {
  await putRecord(keyId(key.hash), OWNER, { name: key.name, last4: key.last4, active: key.active, created_at: key.created_at, updated_at: new Date().toISOString(), updated_by: by });
  keyCache.set(key.hash, { at: Date.now(), key });
}

/* ---------------- each developer's own sites ---------------- */

const devSitesId = (uid: string) => `api-sites:${uid}`;
const devSites = new Map<string, { at: number; sites: string[] }>();

export async function developerSites(uid: string, fresh = false): Promise<string[] | undefined> {
  const hit = devSites.get(uid);
  if (!fresh && hit && Date.now() - hit.at < TTL) return hit.sites;
  try {
    const row = await getRecord(devSitesId(uid));
    const sites = parseSites(row?.data["sites"]);
    devSites.set(uid, { at: Date.now(), sites });
    return sites;
  } catch {
    return hit?.sites;
  }
}

export async function saveDeveloperSites(uid: string, sites: string[], by: string) {
  await putRecord(devSitesId(uid), OWNER, { owner: uid, sites: sites.join(","), updated_at: new Date().toISOString(), updated_by: by });
  devSites.set(uid, { at: Date.now(), sites });
}

/* ---------------- sites seen calling the API ---------------- */

export type CallerRow = { site: string; count: number; last_seen: string; allowed: boolean; key: string };
type Seen = { pending: number; lastFlush: number; allowed: boolean; key: string };
const seen = new Map<string, Seen>();
const FLUSH_EVERY = 10;
const FLUSH_MS = 5000;

/** Counts one call from `site`; writes are batched so busy sites cost few writes. */
export async function noteCaller(site: string | null, allowed: boolean, key: string) {
  const name = site ?? UNKNOWN_SITE;
  let s = seen.get(name);
  const first = !s;
  if (!s) {
    if (seen.size >= 500) seen.clear();
    s = { pending: 0, lastFlush: Date.now(), allowed, key };
    seen.set(name, s);
  }
  const changed = s.allowed !== allowed;
  s.pending += 1;
  s.allowed = allowed;
  s.key = key;
  if (!first && !changed && s.pending < FLUSH_EVERY && Date.now() - s.lastFlush < FLUSH_MS) return;
  const n = s.pending;
  s.pending = 0;
  s.lastFlush = Date.now();
  try {
    const { fsIncrement } = await import("./developer-api");
    await fsIncrement(`luo_subscriptions/api-site:${name}`, n, { user_id: OWNER, site: name, allowed, key: key.slice(0, 80), last_seen: new Date().toISOString() });
  } catch {
    s.pending += n;
  }
}

export async function listCallers(): Promise<CallerRow[]> {
  const rows = await prefixRecords("api-site:");
  return rows
    .map((r) => ({
      site: String(r.data["site"] ?? r.id.replace("api-site:", "")),
      count: Number(r.data["count"] ?? 0) || 0,
      last_seen: String(r.data["last_seen"] ?? ""),
      allowed: r.data["allowed"] === true,
      key: String(r.data["key"] ?? ""),
    }))
    .sort((a, b) => b.last_seen.localeCompare(a.last_seen));
}

export function resetApiControlCaches() {
  control = null;
  keyCache.clear();
  devSites.clear();
  seen.clear();
}
