import { tokenSubject } from "./munowatch";

const BASE = "https://munoapi.com/api/";
type Session = { token: string; uid: number; at: number };
let session: Session | null = null;
let pending: Promise<Session> | null = null;

export class MunowatchUnavailable extends Error {}

function credentials() {
  const key = process.env["MUNOWATCH_API_KEY"];
  const email = process.env["MUNOWATCH_EMAIL"];
  const password = process.env["MUNOWATCH_PASSWORD"];
  if (!key || !email || !password) throw new MunowatchUnavailable("Munowatch is not configured.");
  return { key, email, password, deviceId: process.env["MUNOWATCH_DEVICE_ID"] || "moviemax-web-partner" };
}

async function login(): Promise<Session> {
  const c = credentials();
  const body = new URLSearchParams({
    email: c.email, password: c.password, version: "4.8", device: "web", device_info: "MovieMax website", device_id: c.deviceId,
  });
  const res = await fetch(`${BASE}v2/auth/login`, {
    method: "POST",
    headers: { "X-Api-Key": c.key, Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded" },
    body, signal: AbortSignal.timeout(15000),
  });
  const json = (await res.json().catch(() => null)) as { access_token?: string; error?: boolean } | null;
  const token = json?.access_token;
  const uid = token ? tokenSubject(token) : null;
  if (!res.ok || !token || !uid) {
    console.error("[munowatch] sign-in failed", res.status);
    throw new MunowatchUnavailable("Munowatch sign-in failed.");
  }
  return { token, uid, at: Date.now() };
}

/** One shared partner session; tokens last ~5 minutes, so renew a little early. */
async function getSession(staleToken?: string) {
  if (session && Date.now() - session.at < 4 * 60_000 && session.token !== staleToken) return session;
  if (!pending) pending = login().finally(() => { pending = null; });
  session = await pending;
  return session;
}

/** GET a protected Munowatch route; `path` receives the partner account id. */
export async function munoGet(path: (uid: number) => string): Promise<unknown> {
  const { key } = credentials();
  const call = (s: Session) => fetch(`${BASE}${path(s.uid)}`, {
    headers: { "X-Api-Key": key, Accept: "application/json", Authorization: `Bearer ${s.token}` },
    signal: AbortSignal.timeout(15000),
  });
  let s = await getSession();
  let res = await call(s);
  if (res.status === 401) {
    s = await getSession(s.token);
    res = await call(s);
  }
  if (!res.ok) {
    console.error("[munowatch] request failed", res.status);
    throw new MunowatchUnavailable("Munowatch is temporarily unavailable.");
  }
  return res.json();
}
