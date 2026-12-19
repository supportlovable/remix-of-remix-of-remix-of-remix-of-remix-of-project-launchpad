/**
 * Site whitelist rules for the content API (pure, shared by server and UI).
 * A "site" is a bare host name: no scheme, port, path or leading "www.".
 */
const HOST = /^(localhost|(\d{1,3}\.){3}\d{1,3}|([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24})$/;
export const MAX_SITES = 200;
export const MAX_DEVELOPER_SITES = 20;
/** Name recorded for calls that do not say which site they come from. */
export const UNKNOWN_SITE = "unknown";

export function cleanSite(input: unknown): string | null {
  const raw = String(input ?? "").trim().toLowerCase();
  if (!raw || raw.length > 300) return null;
  const host = (raw.replace(/^[a-z][a-z0-9+.-]*:\/\//, "").replace(/^[^/@]*@/, "").split(/[/?#]/)[0] ?? "")
    .replace(/:\d+$/, "")
    .replace(/^www\./, "")
    .replace(/\.$/, "");
  return host.length <= 100 && HOST.test(host) ? host : null;
}

/** Cleans a pasted list (commas, spaces or new lines); invalid entries are dropped. */
export function parseSites(input: unknown, max = MAX_SITES): string[] {
  const parts = Array.isArray(input) ? input : String(input ?? "").split(/[\s,;]+/);
  const out: string[] = [];
  for (const part of parts) {
    const site = cleanSite(part);
    if (site && !out.includes(site)) out.push(site);
    if (out.length >= max) break;
  }
  return out;
}

/**
 * The site a call comes from. Browsers set Origin/Referer themselves, so those
 * win; servers and apps name their site with `X-Site` or `?site=`.
 */
export function callingSite(request: Request): string | null {
  for (const name of ["origin", "referer", "x-site"]) {
    const site = cleanSite(request.headers.get(name));
    if (site) return site;
  }
  return cleanSite(new URL(request.url).searchParams.get("site"));
}

/** A whitelisted site also covers its sub-domains (app.example.com for example.com). */
export function siteAllowed(site: string | null, allowed: readonly string[]): boolean {
  return !!site && allowed.some((a) => site === a || site.endsWith(`.${a}`));
}

export const notWhitelistedMessage = (site: string | null) =>
  site
    ? `Add whitelist ${site} to MOVIE MAX — this site is not authorised to use the API.`
    : "MOVIE MAX could not tell which site is calling. Call from your whitelisted website, or send its domain in the X-Site header.";
