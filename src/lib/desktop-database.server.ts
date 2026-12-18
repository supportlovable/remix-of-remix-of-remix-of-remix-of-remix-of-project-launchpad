import { ACCOUNT_KEY, ACCOUNT_REST } from "./firebase-projects";
import { fromFirestoreFields } from "./firestore-rest";
import { membershipRecord } from "./card-subscription";

type FsDocument = { fields?: Record<string, unknown>; name?: string };
type QueryResult = { ok: boolean; docs: FsDocument[] };
let firestorePausedUntil = 0;

async function liveQuery(token: string, collection: string, uid: string): Promise<QueryResult> {
  if (Date.now() < firestorePausedUntil) return { ok: false, docs: [] };
  try {
    const res = await fetch(`${ACCOUNT_REST}:runQuery?key=${ACCOUNT_KEY}`, {
      method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, signal: AbortSignal.timeout(10000),
      body: JSON.stringify({ structuredQuery: { from: [{ collectionId: collection }], where: { fieldFilter: { field: { fieldPath: "user_id" }, op: "EQUAL", value: { stringValue: uid } } } } }),
    });
    if (res.status === 429) firestorePausedUntil = Date.now() + 60000;
    if (!res.ok) return { ok: false, docs: [] };
    const rows = await res.json() as { document?: FsDocument; error?: unknown }[];
    if (!Array.isArray(rows) || rows.some((row) => row.error)) return { ok: false, docs: [] };
    const docs = rows.flatMap((row) => row.document ? [row.document] : []);
    if (collection === "user_roles" && !docs.length) {
      const direct = await fetch(`${ACCOUNT_REST}/user_roles/${encodeURIComponent(uid)}?key=${ACCOUNT_KEY}`, { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(8000) });
      if (direct.ok) docs.push(await direct.json() as FsDocument);
      else if (direct.status !== 404) return { ok: false, docs: [] };
    }
    return { ok: true, docs };
  } catch { return { ok: false, docs: [] }; }
}

/**
 * Memberships and roles for the desktop app, read from the account project.
 * UID is supplied by verified Firebase claims, never by a caller-controlled query;
 * a failed read is reported as an outage, never as revoked access.
 */
export async function desktopAccountRecords(uid: string, token: string) {
  const [subsResult, rolesResult] = await Promise.all([
    liveQuery(token, "luo_subscriptions", uid), liveQuery(token, "user_roles", uid),
  ]);
  // Card orders and developer records share the collection but never count as movie access.
  const memberships = subsResult.docs.filter((d) => membershipRecord(
    decodeURIComponent((d.name ?? "").split("/").pop() ?? ""),
    fromFirestoreFields(d.fields as Parameters<typeof fromFirestoreFields>[0]),
  ));
  return { subsResult: { ok: subsResult.ok, docs: memberships }, rolesResult, nowMs: Date.now() };
}
