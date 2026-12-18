import { getRecord, prefixRecords, putRecord, userRecords, type StoreRow } from "./record-store.server";

export type DeveloperRow = StoreRow;

/** The signed-in caller; `admin` is the main admin or an account with an assigned admin role. */
export async function developerUser(idToken: string) {
  const { verifyUploader } = await import("./r2-upload.server");
  const { isAdminEmail } = await import("./admin-identity");
  const who = await verifyUploader(new Request("https://local/", { headers: { authorization: `Bearer ${idToken}` } }));
  if (!who) throw new Error("Please sign in again.");
  let admin = isAdminEmail(who.email);
  if (!admin) {
    const { fsWhere } = await import("./developer-api");
    admin = (await fsWhere("user_roles", "user_id", who.uid).catch(() => [])).some((row) => String(row["role"] ?? "").toLowerCase() === "admin");
  }
  return { uid: who.uid, email: who.email, admin };
}

export async function requireDeveloperAdmin(idToken: string) {
  const who = await developerUser(idToken);
  if (!who.admin) throw new Error("Only the site admin can manage developers.");
  return who;
}

export async function readDeveloperRow<T extends Record<string, unknown>>(id: string, userId?: string) {
  const row = await getRecord(id).catch(() => { throw new Error("Developer data is temporarily unavailable."); });
  if (!row || (userId && row.user_id !== userId)) return null;
  return { ...(row.data as unknown as T), id: row.id.replace(/^developer-(company|order|key|usage):/, ""), user_id: row.user_id } as T & { id: string; user_id: string };
}

export async function writeDeveloperRow(id: string, userId: string, data: Record<string, unknown>, insertOnly = false) {
  await putRecord(id, userId, data, { insertOnly }).catch(() => { throw new Error("Could not save developer data. Please try again."); });
}

export async function listDeveloperRows(prefix?: string, userId?: string): Promise<DeveloperRow[]> {
  try {
    if (!prefix) return userId ? await userRecords(userId) : await prefixRecords("");
    if (!userId) return await prefixRecords(prefix);
    return (await userRecords(userId)).filter((row) => row.id.startsWith(prefix));
  } catch {
    throw new Error("Could not read developer records.");
  }
}

export async function listUserDeveloperSubscriptions(userId: string) {
  const rows = await listDeveloperRows(undefined, userId);
  return rows.filter((row) => !/^(developer-company|developer-order|developer-key|developer-usage|developer-member|developer-invite|card-order):/.test(row.id));
}
