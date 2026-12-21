/**
 * One developer API token for the public content API (/api/public/v1).
 * The admin creates it in Dashboard → Settings; only its SHA-256 hash is
 * stored (Firestore `app_settings/api_token`), so the readable settings
 * document never reveals the token itself.
 */
export const API_TOKEN_KEY = "api_token";

export type ApiTokenSetting = { hash: string; last4: string; created_at: string };

const FIRESTORE_DOC =
  "https://firestore.googleapis.com/v1/projects/movie-max-2027/databases/(default)/documents/app_settings/api_token?key=AIzaSyDVu1ryClgUQ-Jiu3pmGUpg6IGk9n7PnZE";
const CACHE_MS = 60_000;

/** Reads the token from `Authorization: Bearer`, `X-API-Key`, or `?api_key=` / `?token=`. */
export function extractApiToken(request: Request): string | null {
  const auth = request.headers.get("authorization")?.trim();
  if (auth && /^bearer\s+/i.test(auth)) return auth.replace(/^bearer\s+/i, "").trim() || null;
  const header = request.headers.get("x-api-key")?.trim();
  if (header) return header;
  const q = new URL(request.url).searchParams;
  return (q.get("api_key") ?? q.get("token"))?.trim() || null;
}

export async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** New random token: `mmx_` + 48 hex characters. */
export function newApiToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return `mmx_${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}`;
}

export async function tokenMatches(token: string | null, hash: string | null | undefined): Promise<boolean> {
  if (!token || !hash || token.length > 200) return false;
  const got = await sha256Hex(token);
  if (got.length !== hash.length) return false;
  let diff = 0;
  for (let i = 0; i < got.length; i++) diff |= got.charCodeAt(i) ^ hash.charCodeAt(i);
  return diff === 0;
}

/* ---------- server-side read of the stored hash ---------- */

type Stored = { hash: string | null } | undefined; // undefined = could not read
let cached: { hash: string | null; at: number } | null = null;
let readsDownUntil = 0;

async function readStoredHash(): Promise<Stored> {
  if (Date.now() < readsDownUntil) return undefined;
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 2500);
  try {
    const res = await fetch(FIRESTORE_DOC, { signal: ctrl.signal });
    if (res.status === 404) return { hash: null };
    if (res.status === 429) readsDownUntil = Date.now() + 60_000; // daily read quota used up
    if (!res.ok) return undefined;
    const json = (await res.json()) as {
      fields?: { value?: { mapValue?: { fields?: { hash?: { stringValue?: string } } } } };
    };
    const hash = json.fields?.value?.mapValue?.fields?.hash?.stringValue;
    return { hash: hash && /^[0-9a-f]{64}$/.test(hash) ? hash : null };
  } catch {
    return undefined;
  } finally {
    clearTimeout(t);
  }
}

/** Stored token hash; `null` when no token is set, `undefined` when it can't be checked. */
export async function getApiTokenHash(): Promise<string | null | undefined> {
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.hash;
  const stored = await readStoredHash();
  if (stored) {
    cached = { hash: stored.hash, at: Date.now() };
    return stored.hash;
  }
  return undefined; // expired permissions must not bypass replacement or revocation
}

export function resetApiTokenCache() {
  cached = null;
}

/**
 * Access check for /api/public/v1.
 * Order: a key must be sent → the admin's master switch → the key itself
 * (admin-created keys are unlimited; developer keys need a paid plan and are
 * metered) → the calling site must be whitelisted. Every call from a valid
 * key is recorded per site for the admin dashboard.
 * Returns `denied` (error Response) or extra headers to add to the answer.
 */
export async function checkApiAccess(
  request: Request,
  headers: Record<string, string>,
  origin: string,
): Promise<{ denied: Response | null; headers: Record<string, string> }> {
  const fail = (error: string, status: number, extra: Record<string, string> = {}, code?: string) => ({
    denied: Response.json(
      {
        ok: false,
        error,
        ...(code ? { code } : {}),
        ...(status === 402 ? { code: error.startsWith("Developer trial or plan expired") ? "DEVELOPER_SUBSCRIPTION_EXPIRED" : "DEVELOPER_SUBSCRIPTION_REQUIRED", subscribe_url: `${origin}/developer` } : {}),
      },
      { status, headers: { ...headers, ...extra, "cache-control": "no-store" } },
    ),
    headers: {},
  });
  const token = extractApiToken(request);
  if (!token) return fail("Missing API token — get one at " + origin + "/developer", 401);
  if (token.length > 400) return fail("Invalid or missing API token", 401);

  const ctl = await import("./api-control.server");
  const { callingSite, cleanSite, notWhitelistedMessage, siteAllowed } = await import("./api-sites");
  const control = await ctl.loadApiControl();
  const unavailable = () => fail("API permissions could not be verified. Please retry shortly.", 503, { "retry-after": "30" }, "API_ACCESS_UNAVAILABLE");
  if (!control) return unavailable();
  if (control && !control.enabled) {
    return fail("The MOVIE MAX API is switched off by the administrator.", 503, { "retry-after": "300" }, "API_DISABLED");
  }

  const site = callingSite(request);
  const own = ["movie-max.site", cleanSite(origin)].filter((s): s is string => !!s);
  /** Missing permissions fail closed, including a developer's own site list. */
  const siteGate = async (keyName: string, extraSites: string[] | undefined) => {
    if (extraSites === undefined) return { status: 503, error: "API site permissions could not be verified. Please retry shortly." };
    // The site's own pages are trusted only when a browser says so (Origin/Referer);
    // a typed X-Site or ?site= claiming to be this site is not enough.
    const fromBrowser = cleanSite(request.headers.get("origin")) ?? cleanSite(request.headers.get("referer"));
    const ok = siteAllowed(fromBrowser, own) || siteAllowed(site, [...control.sites, ...(extraSites ?? [])]);
    await ctl.noteCaller(site, ok, keyName);
    return ok ? null : { status: 403, error: notWhitelistedMessage(site) };
  };
  const admin = async (keyName: string) => {
    const blocked = await siteGate(keyName, []);
    if (blocked) return fail(blocked.error, blocked.status, {}, "SITE_NOT_WHITELISTED");
    return { denied: null, headers: { "x-plan": "admin", "x-quota-limit": "unlimited" } };
  };
  const off = () => fail("This API key was deactivated by the administrator.", 401, {}, "KEY_DEACTIVATED");

  if (token.startsWith("mmx_adm_")) {
    // A signature proves issuance, not that the key is still active.
    const { verifySignedKey } = await import("./api-signing.server");
    if (!(await verifySignedKey(token))) return fail("Invalid or missing API token", 401);
    const saved = await ctl.adminKey(await sha256Hex(token));
    if (saved) return saved.active ? admin(saved.name) : off();
    if (saved === undefined) return unavailable();
    // Not in the key list: only the earlier single token may still pass.
    const stored = await getApiTokenHash();
    if (control?.legacy === false) return off();
    if (stored === undefined) return unavailable();
    if (await tokenMatches(token, stored)) return admin("Earlier token");
    return fail("This API token was replaced or deactivated — ask the site admin for a new one", 401);
  }

  if (token.startsWith("mmx_live_")) {
    const { checkDeveloperKey } = await import("./developer-api");
    const r = await checkDeveloperKey(token, origin, async (uid, keyName) => siteGate(keyName, await ctl.developerSites(uid)));
    if (!r.ok) return fail(r.error, r.status, r.headers, r.status === 403 ? "SITE_NOT_WHITELISTED" : undefined);
    return { denied: null, headers: r.headers };
  }

  if (control?.legacy === false) return off();
  const hash = await getApiTokenHash();
  if (await tokenMatches(token, hash ?? null)) return admin("Earlier token");
  if (hash === undefined) {
    return fail("This is an old-style API token that needs the database to check it, and the database is busy. Ask the site admin for a new key that always works.", 503, { "retry-after": "60" });
  }
  return fail("Invalid or missing API token", 401);
}
