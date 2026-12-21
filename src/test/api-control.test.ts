import { afterEach, describe, expect, it, vi } from "vitest";
import { callingSite, cleanSite, notWhitelistedMessage, parseSites, siteAllowed } from "@/lib/api-sites";
import { checkApiAccess, sha256Hex, resetApiTokenCache } from "@/lib/api-token";
import { openSealed, sealUrl, signApiKey } from "@/lib/api-signing.server";
import { resetApiControlCaches, loadApiControl, adminKey, developerSites } from "@/lib/api-control.server";

const req = (headers: Record<string, string> = {}, url = "https://movie-max.site/api/public/v1/luo") => new Request(url, { headers });

describe("site whitelist rules", () => {
  it("reduces any address to its bare domain", () => {
    expect(cleanSite("https://www.Example.com:8443/watch?x=1")).toBe("example.com");
    expect(cleanSite("example.com")).toBe("example.com");
    expect(cleanSite("null")).toBeNull();
    expect(cleanSite("not a site")).toBeNull();
  });
  it("cleans a pasted list and drops duplicates and junk", () => {
    expect(parseSites("a.com, https://b.org/x\nwww.a.com ???")).toEqual(["a.com", "b.org"]);
  });
  it("knows the calling site from Origin, then Referer, then X-Site or ?site=", () => {
    expect(callingSite(req({ origin: "https://shop.example.com", "x-site": "other.com" }))).toBe("shop.example.com");
    expect(callingSite(req({ referer: "https://films.ug/watch/1" }))).toBe("films.ug");
    expect(callingSite(req({ "x-site": "backend.io" }))).toBe("backend.io");
    expect(callingSite(req({}, "https://movie-max.site/api/public/v1/luo?site=app.ke"))).toBe("app.ke");
    expect(callingSite(req())).toBeNull();
  });
  it("allows a whitelisted site and its sub-domains only", () => {
    expect(siteAllowed("example.com", ["example.com"])).toBe(true);
    expect(siteAllowed("app.example.com", ["example.com"])).toBe(true);
    expect(siteAllowed("badexample.com", ["example.com"])).toBe(false);
    expect(siteAllowed(null, ["example.com"])).toBe(false);
  });
  it("tells a refused site to ask for whitelisting", () => {
    expect(notWhitelistedMessage("site.com")).toBe("Add whitelist site.com to MOVIE MAX — this site is not authorised to use the API.");
  });
});

describe("sealed media addresses", () => {
  it("hides the real address and opens only its own tokens", async () => {
    const url = "https://files.example.net/videos/a.mp4";
    const token = await sealUrl(url);
    expect(token).not.toContain("example");
    expect(atob(token.replace(/-/g, "+").replace(/_/g, "/"))).not.toContain("example");
    expect(await sealUrl(url)).toBe(token);
    expect(await openSealed(token)).toBe(url);
    expect(await openSealed(token.slice(0, -2) + "AA")).toBeNull();
    expect(await openSealed("abc")).toBeNull();
  });
});

/** Fake record store: document id → fields. */
function store(records: Record<string, Record<string, unknown>>) {
  const writes: string[] = [];
  const fs = (data: Record<string, unknown>) =>
    Object.fromEntries(Object.entries(data).map(([k, v]) => [k, typeof v === "boolean" ? { booleanValue: v } : { stringValue: String(v) }]));
  const fake = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.includes(":commit")) { writes.push(String(init?.body)); return Response.json({}); }
    const m = /luo_subscriptions\/([^?]+)/.exec(url);
    const id = m ? decodeURIComponent(m[1] ?? "") : "";
    const data = records[id];
    if (!m || !data) return new Response("{}", { status: 404 });
    return Response.json({ name: `x/luo_subscriptions/${encodeURIComponent(id)}`, fields: fs(data) });
  }) as typeof fetch;
  return { fake, writes };
}

describe("API access control", () => {
  const orig = globalThis.fetch;
  afterEach(() => { globalThis.fetch = orig; resetApiControlCaches(); resetApiTokenCache(); vi.restoreAllMocks(); });
  const setup = async (control: Record<string, unknown>, keyActive = true) => {
    const token = await signApiKey({ t: "admin", v: 1, n: "t" });
    const s = store({ "api-control:main": control, [`api-admin-key:${await sha256Hex(token)}`]: { name: "Test key", active: keyActive } });
    globalThis.fetch = s.fake;
    resetApiControlCaches();
    const call = (headers: Record<string, string>) => checkApiAccess(req({ authorization: `Bearer ${token}`, ...headers }), {}, "https://movie-max.site");
    return { call, writes: s.writes };
  };

  it("serves a whitelisted site and refuses any other with the whitelist message", async () => {
    const { call, writes } = await setup({ enabled: true, sites: "good.com" });
    expect((await call({ origin: "https://good.com" })).denied).toBeNull();
    const refused = (await call({ origin: "https://bad.com" })).denied;
    expect(refused?.status).toBe(403);
    expect(await refused?.json()).toMatchObject({ code: "SITE_NOT_WHITELISTED", error: "Add whitelist bad.com to MOVIE MAX — this site is not authorised to use the API." });
    expect((await call({})).denied?.status).toBe(403);
    expect(writes.some((w) => w.includes("api-site:bad.com"))).toBe(true);
    expect(writes.some((w) => w.includes("api-site:good.com"))).toBe(true);
  });
  it("refuses a deactivated key even from a whitelisted site", async () => {
    const { call } = await setup({ enabled: true, sites: "good.com" }, false);
    const res = (await call({ origin: "https://good.com" })).denied;
    expect(res?.status).toBe(401);
    expect(await res?.json()).toMatchObject({ code: "KEY_DEACTIVATED" });
  });
  it("refuses every key while the admin has switched the API off", async () => {
    const { call } = await setup({ enabled: false, sites: "good.com" });
    const res = (await call({ origin: "https://good.com" })).denied;
    expect(res?.status).toBe(503);
    expect(await res?.json()).toMatchObject({ code: "API_DISABLED" });
  });
  it("serves the site's own pages, but not a caller that only claims to be this site", async () => {
    const { call } = await setup({ enabled: true, sites: "" });
    expect((await call({ referer: "https://movie-max.site/doc" })).denied).toBeNull();
    expect((await call({ "x-site": "movie-max.site" })).denied?.status).toBe(403);
  });
  it("refuses a signed key if the master permissions cannot be read", async () => {
    const { call } = await setup({ enabled: true, sites: "good.com" });
    globalThis.fetch = (async () => new Response("", { status: 429 })) as typeof fetch;
    const response = (await call({ origin: "https://good.com" })).denied;
    expect(response?.status).toBe(503);
    expect(await response?.json()).toMatchObject({ code: "API_ACCESS_UNAVAILABLE" });
  });
  it("refuses a signed key if its active record cannot be read", async () => {
    const { call } = await setup({ enabled: true, sites: "good.com" });
    await loadApiControl();
    globalThis.fetch = (async () => new Response("", { status: 503 })) as typeof fetch;
    expect((await call({ origin: "https://good.com" })).denied?.status).toBe(503);
  });
  it("never reuses expired settings, key or developer-site permissions during an outage", async () => {
    const token = await signApiKey({ t: "admin", v: 1, n: "cache-test" });
    const hash = await sha256Hex(token);
    globalThis.fetch = store({
      "api-control:main": { enabled: true, sites: "good.com" },
      [`api-admin-key:${hash}`]: { active: true },
      "api-sites:owner": { sites: "good.com" },
    }).fake;
    resetApiControlCaches();
    expect(await loadApiControl()).toMatchObject({ enabled: true });
    expect(await adminKey(hash)).toMatchObject({ active: true });
    expect(await developerSites("owner")).toEqual(["good.com"]);
    vi.spyOn(Date, "now").mockReturnValue(Date.now() + 61_000);
    globalThis.fetch = (async () => new Response("", { status: 429 })) as typeof fetch;
    expect(await loadApiControl()).toBeUndefined();
    expect(await adminKey(hash)).toBeUndefined();
    expect(await developerSites("owner")).toBeUndefined();
  });
});
