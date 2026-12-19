/**
 * Self-checking API keys: each key carries a signature made with this
 * server-only secret, so a key can be verified with zero database reads
 * (Firestore's free daily read quota often runs out). Env var overrides.
 */
const FALLBACK_SECRET = "cc031ffd245a28053219b82d4d033466234c48ce1b2426c16af30173a0c41252";

export type SignedPayload =
  | { t: "admin"; v: number; n?: string }
  | { t: "dev"; u: string; p: string; e: number | null; i: number };

const enc = new TextEncoder();
const b64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromB64url = (s: string) =>
  Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

function secret(): string {
  const env = typeof process !== "undefined" ? process.env?.["API_SIGNING_SECRET"] : undefined;
  return env && env.length >= 32 ? env : FALLBACK_SECRET;
}

async function hmac(data: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret()), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64url(new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(data))));
}

const PREFIX = { admin: "mmx_adm_", dev: "mmx_live_" } as const;

export async function signApiKey(payload: SignedPayload): Promise<string> {
  const body = b64url(enc.encode(JSON.stringify(payload)));
  const prefix = PREFIX[payload.t];
  return `${prefix}${body}.${await hmac(prefix + body)}`;
}

/** Payload of a genuinely signed key, or null (unsigned, tampered or malformed). */
export async function verifySignedKey(token: string): Promise<SignedPayload | null> {
  const prefix = token.startsWith(PREFIX.admin) ? PREFIX.admin : token.startsWith(PREFIX.dev) ? PREFIX.dev : null;
  if (!prefix || token.length > 400) return null;
  const [body, sig, extra] = token.slice(prefix.length).split(".");
  if (!body || !sig || extra !== undefined) return null;
  const want = await hmac(prefix + body);
  if (want.length !== sig.length) return null;
  let diff = 0;
  for (let i = 0; i < want.length; i++) diff |= want.charCodeAt(i) ^ sig.charCodeAt(i);
  if (diff !== 0) return null;
  try {
    const p = JSON.parse(new TextDecoder().decode(fromB64url(body))) as SignedPayload;
    if (prefix === PREFIX.admin && p.t === "admin") return p;
    if (prefix === PREFIX.dev && p.t === "dev" && typeof p.u === "string" && typeof p.p === "string") return p;
  } catch {
    /* malformed */
  }
  return null;
}

/* ---------- opaque media addresses ---------- */

let sealKey: { secret: string; key: Promise<CryptoKey> } | null = null;
function aesKey(): Promise<CryptoKey> {
  const s = secret();
  if (sealKey?.secret !== s) {
    sealKey = {
      secret: s,
      key: crypto.subtle
        .digest("SHA-256", enc.encode(`seal:${s}`))
        .then((raw) => crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"])),
    };
  }
  return sealKey.key;
}

/**
 * Turns a media address into an unreadable token, so API answers never show
 * where a file is stored. The same address always gives the same token
 * (browser caches keep working).
 */
export async function sealUrl(url: string): Promise<string> {
  const mac = fromB64url(await hmac(`iv:${url}`));
  const iv = mac.slice(0, 12);
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await aesKey(), enc.encode(url)));
  const out = new Uint8Array(12 + body.length);
  out.set(iv);
  out.set(body, 12);
  return b64url(out);
}

/** The address inside a token made by `sealUrl`, or null for anything else. */
export async function openSealed(token: string | null | undefined): Promise<string | null> {
  if (!token || token.length > 4000 || !/^[\w-]+$/.test(token)) return null;
  try {
    const bytes = fromB64url(token);
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes.slice(0, 12) }, await aesKey(), bytes.slice(12));
    const url = new TextDecoder().decode(plain);
    return /^https:\/\//.test(url) ? url : null;
  } catch {
    return null;
  }
}
