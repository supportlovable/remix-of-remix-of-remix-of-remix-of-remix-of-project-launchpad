import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { BookOpen, Copy, Globe, KeyRound, Plus, Power, ShieldCheck, ShieldOff, X } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { getFbAuth } from "@/lib/firebase";
import { cleanSite, UNKNOWN_SITE } from "@/lib/api-sites";
import { createAdminApiKey, getApiControl, setAdminApiKey, setApiEnabled, setApiSites, setEarlierToken } from "@/lib/api-control.functions";
import { Empty, Panel, Pill, ghostBtn, goldBtn, softField } from "./ui";

async function idToken() {
  const user = getFbAuth().currentUser;
  if (!user) throw new Error("Please sign in again");
  return user.getIdToken();
}
const when = (iso: string) => (iso ? new Date(iso).toLocaleString() : "—");
const smallBtn = "inline-flex h-8 items-center gap-1.5 rounded-full bg-white/70 px-3 text-[12px] font-bold ring-1 ring-black/5 transition hover:bg-white disabled:opacity-50";

/** Admin control of the content API: on/off, keys, allowed sites and who is calling. */
export function ApiControlPanel() {
  const qc = useQueryClient();
  const load = useServerFn(getApiControl);
  const enableFn = useServerFn(setApiEnabled);
  const sitesFn = useServerFn(setApiSites);
  const createFn = useServerFn(createAdminApiKey);
  const keyFn = useServerFn(setAdminApiKey);
  const earlierFn = useServerFn(setEarlierToken);
  const [name, setName] = useState("");
  const [site, setSite] = useState("");
  const [made, setMade] = useState<{ name: string; token: string } | null>(null);

  const q = useQuery({ queryKey: ["api-control"], queryFn: async () => load({ data: { idToken: await idToken() } }), refetchInterval: 30_000 });
  const done = (message: string) => {
    toast.success(message);
    void qc.invalidateQueries({ queryKey: ["api-control"] });
  };
  const onError = (e: Error) => toast.error(e.message);

  const toggle = useMutation({
    mutationFn: async (enabled: boolean) => enableFn({ data: { idToken: await idToken(), enabled } }),
    onSuccess: (_r, enabled) => done(enabled ? "API switched on" : "API switched off — every key stops within a minute"),
    onError,
  });
  const saveSites = useMutation({
    mutationFn: async (sites: string[]) => sitesFn({ data: { idToken: await idToken(), sites } }),
    onSuccess: () => { setSite(""); done("Allowed sites saved"); },
    onError,
  });
  const create = useMutation({
    mutationFn: async () => {
      const label = name.trim() || "API key";
      const r = await createFn({ data: { idToken: await idToken(), name: label } });
      return { name: label, token: r.token };
    },
    onSuccess: (r) => { setMade(r); setName(""); done("Key created — copy it now"); },
    onError,
  });
  const setKey = useMutation({
    mutationFn: async (v: { hash: string; active: boolean }) => keyFn({ data: { idToken: await idToken(), ...v } }),
    onSuccess: (_r, v) => done(v.active ? "Key switched on" : "Key deactivated — it stops working within a minute"),
    onError,
  });
  const setEarlier = useMutation({
    mutationFn: async (active: boolean) => earlierFn({ data: { idToken: await idToken(), active } }),
    onSuccess: (_r, active) => done(active ? "Earlier token switched on" : "Earlier token deactivated"),
    onError,
  });

  const d = q.data;
  const sites = d?.sites ?? [];
  const addSite = (raw: string) => {
    const clean = cleanSite(raw);
    if (!clean) return void toast.error("Type a website address like example.com");
    if (sites.includes(clean)) return void toast.message(`${clean} is already allowed`);
    saveSites.mutate([...sites, clean]);
  };

  return (
    <Panel
      title="Site API"
      action={
        d && (
          <label className="inline-flex items-center gap-2 text-[12px] font-bold">
            <Power className="size-4" /> {d.enabled ? "API is on" : "API is off"}
            <Switch checked={d.enabled} disabled={toggle.isPending} onCheckedChange={(v) => toggle.mutate(v)} aria-label="Switch the API on or off" />
          </label>
        )
      }
    >
      {q.isLoading && <Empty>Loading API settings…</Empty>}
      {q.isError && <Empty>{q.error instanceof Error ? q.error.message : "Could not load API settings"}</Empty>}
      {d && (
        <div className="space-y-5">
          {!d.enabled && (
            <p className="rounded-2xl bg-white/70 p-3 text-[12px] font-semibold text-destructive">
              The API is switched off. Every key, including keys people were already using, is refused until you switch it back on.
            </p>
          )}

          <div className="space-y-2">
            <p className="flex items-center gap-2 text-[13px] font-bold"><KeyRound className="size-4" /> API keys</p>
            <form className="flex flex-col gap-2 sm:flex-row" onSubmit={(e) => { e.preventDefault(); create.mutate(); }}>
              <input className={softField} maxLength={60} placeholder="Who is this key for? e.g. John's site" value={name} onChange={(e) => setName(e.target.value)} />
              <button type="submit" disabled={create.isPending} className={`${goldBtn} inline-flex shrink-0 items-center justify-center gap-2`}>
                <Plus className="size-4" /> {create.isPending ? "Creating…" : "Generate key"}
              </button>
            </form>
            {made && (
              <div className="flex items-center gap-2 rounded-2xl bg-white/65 p-2">
                <code className="min-w-0 flex-1 break-all px-2 font-mono text-[12px]"><span className="font-sans font-bold">{made.name}: </span>{made.token}</code>
                <button type="button" onClick={() => void navigator.clipboard.writeText(made.token).then(() => toast.success("Key copied"))} className={smallBtn}>
                  <Copy className="size-3.5" /> Copy
                </button>
              </div>
            )}
            <p className="text-[11px] opacity-55">Generate as many keys as you need, one per person or site. The full key shows only once, so copy it straight away.</p>
            <div className="divide-y divide-black/5 overflow-hidden rounded-2xl bg-white/50">
              {d.earlierToken.exists && (
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-3">
                  <div className="min-w-0"><p className="truncate text-[13px] font-bold">Earlier shared token</p><p className="text-[11px] opacity-55">Created before separate keys existed</p></div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Pill tone={d.earlierToken.active ? "on" : "off"}>{d.earlierToken.active ? "Active" : "Deactivated"}</Pill>
                    <button type="button" disabled={setEarlier.isPending} onClick={() => setEarlier.mutate(!d.earlierToken.active)} className={smallBtn}>{d.earlierToken.active ? "Deactivate" : "Activate"}</button>
                  </div>
                </div>
              )}
              {d.keys.map((k) => (
                <div key={k.hash} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-3">
                  <div className="min-w-0"><p className="truncate text-[13px] font-bold">{k.name}</p><p className="truncate text-[11px] opacity-55">…{k.last4} · created {when(k.created_at)}</p></div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Pill tone={k.active ? "on" : "off"}>{k.active ? "Active" : "Deactivated"}</Pill>
                    <button type="button" disabled={setKey.isPending} onClick={() => setKey.mutate({ hash: k.hash, active: !k.active })} className={smallBtn}>{k.active ? "Deactivate" : "Activate"}</button>
                  </div>
                </div>
              ))}
              {!d.keys.length && !d.earlierToken.exists && <Empty>No keys yet — generate the first one above.</Empty>}
            </div>
          </div>

          <div className="space-y-2">
            <p className="flex items-center gap-2 text-[13px] font-bold"><ShieldCheck className="size-4" /> Allowed sites</p>
            <form className="flex flex-col gap-2 sm:flex-row" onSubmit={(e) => { e.preventDefault(); addSite(site); }}>
              <input className={softField} placeholder="example.com" value={site} onChange={(e) => setSite(e.target.value)} />
              <button type="submit" disabled={saveSites.isPending} className={`${ghostBtn} inline-flex shrink-0 items-center justify-center gap-2`}><Plus className="size-4" /> Allow site</button>
            </form>
            <div className="flex flex-wrap gap-2">
              {sites.map((s) => (
                <span key={s} className="inline-flex items-center gap-1.5 rounded-full bg-white/70 py-1 pl-3 pr-1.5 text-[12px] font-bold ring-1 ring-black/5">
                  {s}
                  <button type="button" aria-label={`Remove ${s}`} disabled={saveSites.isPending} onClick={() => saveSites.mutate(sites.filter((x) => x !== s))} className="grid size-5 place-items-center rounded-full hover:bg-black/10"><X className="size-3" /></button>
                </span>
              ))}
              {!sites.length && <p className="text-[12px] opacity-60">No sites allowed yet. Only your own website can use the API.</p>}
            </div>
            <p className="text-[11px] opacity-55">A site here may use any key. Its sub-domains are included. Developers add their own sites in their dashboard, for their keys only. A site that is not allowed is told to ask MOVIE MAX to add it, and gets no movies, videos or downloads.</p>
          </div>

          <div className="space-y-2">
            <p className="flex items-center gap-2 text-[13px] font-bold"><Globe className="size-4" /> Sites calling the API</p>
            <div className="divide-y divide-black/5 overflow-hidden rounded-2xl bg-white/50">
              {d.callers.map((c) => {
                const known = c.site !== UNKNOWN_SITE;
                const allowedNow = sites.some((a) => c.site === a || c.site.endsWith(`.${a}`));
                return (
                  <div key={c.site} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-3">
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-bold">{known ? c.site : "No site named (server or app)"}</p>
                      <p className="truncate text-[11px] opacity-55">{c.count.toLocaleString()} calls · last {when(c.last_seen)}{c.key ? ` · ${c.key}` : ""}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <Pill tone={c.allowed ? "on" : "off"}>{c.allowed ? "Allowed" : "Refused"}</Pill>
                      {known && !allowedNow && !c.allowed && (
                        <button type="button" disabled={saveSites.isPending} onClick={() => addSite(c.site)} className={smallBtn}><ShieldCheck className="size-3.5" /> Allow</button>
                      )}
                      {known && allowedNow && (
                        <button type="button" disabled={saveSites.isPending} onClick={() => saveSites.mutate(sites.filter((x) => x !== c.site))} className={smallBtn}><ShieldOff className="size-3.5" /> Block</button>
                      )}
                    </div>
                  </div>
                );
              })}
              {!d.callers.length && <Empty>No site has called the API yet.</Empty>}
            </div>
            <p className="text-[11px] opacity-55">
              {d.partial ? "Some of this list could not be loaded just now. " : ""}Changes reach the live API within a minute.{" "}
              <a href="/doc" target="_blank" rel="noopener" className="inline-flex items-center gap-1 font-semibold underline"><BookOpen className="size-3" /> Developer guide</a>
            </p>
          </div>
        </div>
      )}
    </Panel>
  );
}
