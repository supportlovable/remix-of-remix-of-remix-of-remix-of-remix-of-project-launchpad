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

type AuthReply = { access_token?: string; error?: boolean; error_msg?: string } | null;

async function authPost(route: "login" | "signup", c: ReturnType<typeof credentials>) {
  const body = new URLSearchParams({
    email: c.email, password: c.password, version: "4.8", device: "web", device_info: "MovieMax website", device_id: c.deviceId,
  });
  if (route === "signup") {
    body.set("username", "MovieMax");
    body.set("password1", c.password);
  }
  const res = await fetch(`${BASE}v2/auth/${route}`, {
    method: "POST",
    headers: { "X-Api-Key": c.key, Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded" },
    body, signal: AbortSignal.timeout(15000),
  });
  const json = (await res.json().catch(() => null)) as AuthReply;
  return { status: res.status, json };
}

/** Signs the site's own account in; the first time, the account is created from the saved details. */
async function login(): Promise<Session> {
  const c = credentials();
  let reply = await authPost("login", c);
  if (!reply.json?.access_token) {
    const created = await authPost("signup", c);
    console.error("[munowatch] sign-in failed", reply.status, reply.json?.error_msg ?? "", "| signup", created.status, created.json?.error_msg ?? "");
    reply = created.json?.access_token ? created : await authPost("login", c);
  }
  const token = reply.json?.access_token;
  const uid = token ? tokenSubject(token) : null;
  if (!token || !uid) {
    console.error("[munowatch] sign-in failed", reply.status, reply.json?.error_msg ?? "");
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

/** Munowatch blocks an account that asks too fast ("Unusual activity"), so list calls run one at a time with a pause. */
const GAP_MS = 450;
let tail: Promise<unknown> = Promise.resolve();
let blockedUntil = 0;
let strikes = 0;

function paced<T>(job: () => Promise<T>): Promise<T> {
  const run = tail.then(job, job);
  tail = run.then(() => undefined, () => undefined).then(() => new Promise((r) => setTimeout(r, GAP_MS)));
  return run;
}

/** Seconds left before Munowatch may be asked again (0 when clear). */
export function munoCooldown() {
  return Math.max(0, Math.ceil((blockedUntil - Date.now()) / 1000));
}

async function request(path: (uid: number) => string): Promise<unknown> {
  if (Date.now() < blockedUntil) throw new MunowatchUnavailable("Munowatch is busy.");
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
  if (res.status === 429) {
    strikes = Math.min(strikes + 1, 5);
    blockedUntil = Date.now() + 60_000 * 2 ** (strikes - 1);
    console.error("[munowatch] asked to slow down; pausing", munoCooldown(), "s");
    throw new MunowatchUnavailable("Munowatch is busy.");
  }
  if (!res.ok) {
    console.error("[munowatch] request failed", res.status);
    throw new MunowatchUnavailable("Munowatch is temporarily unavailable.");
  }
  strikes = 0;
  return res.json();
}

/**
 * GET a protected Munowatch route; `path` receives the site account id.
 * `urgent` (one title a visitor opened) skips the queue that list paging waits in.
 */
export function munoGet(path: (uid: number) => string, urgent = false): Promise<unknown> {
  return urgent ? request(path) : paced(() => request(path));
}
