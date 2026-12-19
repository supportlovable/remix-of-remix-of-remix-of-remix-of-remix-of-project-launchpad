import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { MAX_DEVELOPER_SITES, MAX_SITES } from "./api-sites";

/** Admin and developer controls for the content API. Every call re-checks who is asking. */
const auth = z.object({ idToken: z.string().min(20).max(12000) });
const siteList = (max: number) => z.array(z.string().trim().min(1).max(300)).max(max);

export const getApiControl = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => auth.parse(d))
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("./admin-guard.server");
    await requireAdmin(data.idToken);
    const ctl = await import("./api-control.server");
    const { getApiTokenHash } = await import("./api-token");
    const [control, keys, callers, legacyHash] = await Promise.all([
      ctl.loadApiControl(true),
      ctl.listAdminKeys().catch(() => null),
      ctl.listCallers().catch(() => null),
      getApiTokenHash().catch(() => undefined),
    ]);
    if (!control) throw new Error("API settings can't be read right now. Please try again shortly.");
    return {
      enabled: control.enabled,
      sites: control.sites,
      earlierToken: { exists: !!legacyHash, active: control.legacy },
      keys: keys ?? [],
      callers: callers ?? [],
      partial: !keys || !callers,
    };
  });

export const setApiEnabled = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => auth.extend({ enabled: z.boolean() }).parse(d))
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("./admin-guard.server");
    const who = await requireAdmin(data.idToken);
    const { saveApiControl } = await import("./api-control.server");
    await saveApiControl({ enabled: data.enabled }, who.uid);
    return { ok: true as const };
  });

export const setEarlierToken = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => auth.extend({ active: z.boolean() }).parse(d))
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("./admin-guard.server");
    const who = await requireAdmin(data.idToken);
    const { saveApiControl } = await import("./api-control.server");
    await saveApiControl({ legacy: data.active }, who.uid);
    return { ok: true as const };
  });

export const setApiSites = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => auth.extend({ sites: siteList(MAX_SITES) }).parse(d))
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("./admin-guard.server");
    const who = await requireAdmin(data.idToken);
    const { parseSites } = await import("./api-sites");
    const { saveApiControl } = await import("./api-control.server");
    const next = await saveApiControl({ sites: parseSites(data.sites) }, who.uid);
    return { ok: true as const, sites: next.sites };
  });

export const createAdminApiKey = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => auth.extend({ name: z.string().trim().min(1).max(60) }).parse(d))
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("./admin-guard.server");
    const who = await requireAdmin(data.idToken);
    const { signApiKey } = await import("./api-signing.server");
    const { sha256Hex } = await import("./api-token");
    const { saveAdminKey } = await import("./api-control.server");
    const token = await signApiKey({ t: "admin", v: Date.now(), n: crypto.randomUUID().slice(0, 8) });
    await saveAdminKey({ hash: await sha256Hex(token), name: data.name, last4: token.slice(-4), active: true, created_at: new Date().toISOString() }, who.uid);
    return { ok: true as const, token };
  });

export const setAdminApiKey = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => auth.extend({ hash: z.string().regex(/^[0-9a-f]{64}$/), active: z.boolean() }).parse(d))
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("./admin-guard.server");
    const who = await requireAdmin(data.idToken);
    const ctl = await import("./api-control.server");
    const key = (await ctl.listAdminKeys()).find((k) => k.hash === data.hash);
    if (!key) throw new Error("Key not found.");
    await ctl.saveAdminKey({ ...key, active: data.active }, who.uid);
    return { ok: true as const };
  });

/* ---------------- developer's own whitelist ---------------- */

export const getDeveloperSites = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => auth.parse(d))
  .handler(async ({ data }) => {
    const { resolveDeveloperActor } = await import("./developer-team.server");
    const actor = await resolveDeveloperActor(data.idToken);
    const { developerSites } = await import("./api-control.server");
    const sites = await developerSites(actor.ownerUid, true);
    if (!sites) throw new Error("Your sites can't be loaded right now. Please try again shortly.");
    return { sites, canEdit: ["owner", "developer"].includes(actor.role), max: MAX_DEVELOPER_SITES };
  });

export const saveDeveloperSitesFn = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => auth.extend({ sites: siteList(MAX_DEVELOPER_SITES) }).parse(d))
  .handler(async ({ data }) => {
    const { resolveDeveloperActor } = await import("./developer-team.server");
    const actor = await resolveDeveloperActor(data.idToken);
    if (!["owner", "developer"].includes(actor.role)) return { ok: false as const, error: "Your company role does not allow changing sites." };
    if (actor.company?.status === "suspended") return { ok: false as const, error: "This company is deactivated. Contact the site admin." };
    const { parseSites } = await import("./api-sites");
    const { saveDeveloperSites } = await import("./api-control.server");
    const sites = parseSites(data.sites, MAX_DEVELOPER_SITES);
    await saveDeveloperSites(actor.ownerUid, sites, actor.uid);
    return { ok: true as const, sites };
  });
