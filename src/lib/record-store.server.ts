/**
 * Server-side records kept in the account project's `luo_subscriptions`
 * collection: memberships, card orders (`card-order:`) and developer records
 * (`developer-*`). The document id is the record id; `user_id` is its owner.
 */
import { ACCOUNT_DOCS, ACCOUNT_KEY, ACCOUNT_REST } from "./firebase-projects";
import { firestoreFields, fromFirestoreFields, type JsonValue } from "./firestore-rest";

export type StoreRow = { id: string; user_id: string; data: Record<string, JsonValue> };

const COLLECTION = "luo_subscriptions";
type FsDoc = { name: string; fields?: Parameters<typeof fromFirestoreFields>[0] };

const docUrl = (id: string) => `${ACCOUNT_REST}/${COLLECTION}/${encodeURIComponent(id)}?key=${ACCOUNT_KEY}`;
const headers = (token?: string) => ({ "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) });

function toRow(document: FsDoc): StoreRow {
  const data = fromFirestoreFields(document.fields) as Record<string, JsonValue>;
  const id = decodeURIComponent(document.name.split("/").pop() ?? "");
  return { id, user_id: String(data["user_id"] ?? ""), data };
}

export async function getRecord(id: string, token?: string): Promise<StoreRow | null> {
  const res = await fetch(docUrl(id), { headers: headers(token), signal: AbortSignal.timeout(8000) });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`record read ${res.status}`);
  return toRow((await res.json()) as FsDoc);
}

/** Replaces the record. With `insertOnly` an existing record is left untouched and `false` is returned. */
export async function putRecord(id: string, userId: string, data: Record<string, unknown>, options: { insertOnly?: boolean; token?: string } = {}): Promise<boolean> {
  const res = await fetch(`${docUrl(id)}${options.insertOnly ? "&currentDocument.exists=false" : ""}`, {
    method: "PATCH", headers: headers(options.token), signal: AbortSignal.timeout(8000),
    body: JSON.stringify({ fields: firestoreFields({ ...data, user_id: userId }) }),
  });
  if (options.insertOnly && (res.status === 409 || res.status === 400)) {
    const body = await res.text();
    if (/ALREADY_EXISTS|FAILED_PRECONDITION/.test(body)) return false;
    throw new Error(`record write ${res.status}`);
  }
  if (!res.ok) throw new Error(`record write ${res.status}`);
  return true;
}

async function runQuery(where: unknown, token?: string): Promise<StoreRow[]> {
  const res = await fetch(`${ACCOUNT_REST}:runQuery?key=${ACCOUNT_KEY}`, {
    method: "POST", headers: headers(token), signal: AbortSignal.timeout(12000),
    body: JSON.stringify({ structuredQuery: { from: [{ collectionId: COLLECTION }], where } }),
  });
  if (!res.ok) throw new Error(`record query ${res.status}`);
  const rows = (await res.json()) as { document?: FsDoc; error?: unknown }[];
  if (!Array.isArray(rows) || rows.some((row) => row.error)) throw new Error("record query failed");
  return rows.flatMap((row) => (row.document ? [toRow(row.document)] : []));
}

const field = (fieldPath: string, op: string, value: unknown) => ({ fieldFilter: { field: { fieldPath }, op, value } });

/** Every record owned by one account. */
export function userRecords(userId: string, token?: string) {
  return runQuery(field("user_id", "EQUAL", { stringValue: userId }), token);
}

/** Every record whose id starts with `prefix` (document-name range, no index needed). */
export function prefixRecords(prefix: string, token?: string) {
  const ref = (id: string) => ({ referenceValue: `${ACCOUNT_DOCS}/${COLLECTION}/${id}` });
  return runQuery({ compositeFilter: { op: "AND", filters: [
    field("__name__", "GREATER_THAN_OR_EQUAL", ref(prefix)),
    field("__name__", "LESS_THAN", ref(`${prefix}\uf8ff`)),
  ] } }, token);
}
