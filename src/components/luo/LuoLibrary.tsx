import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  listAllEpisodes,
  listLuoTitles,
  recentEpisodeTags,
  type LuoLanguage,
  type LuoTitle,
} from "@/lib/luo";
import { matchesVj, vjInfo } from "@/lib/vj";
import { LuoHero } from "@/components/luo/LuoHero";
import { HoverPreview } from "@/components/youku/HoverPreview";
import { UploadPreview } from "@/components/youku/UploadPreview";
import { PosterFrame, PosterText } from "@/components/youku/PosterCard";

export function LuoLibrary({ language, vj = "" }: { language: LuoLanguage; vj?: string }) {
  const q = useQuery({
    queryKey: ["luo-titles", language],
    queryFn: () => listLuoTitles(language),
    staleTime: 30 * 1000,
  });

  const epQuery = useQuery({
    queryKey: ["luo-all-episodes"],
    queryFn: listAllEpisodes,
    staleTime: 60 * 1000,
  });

  const allEpisodes = epQuery.data ?? [];
  const freshTags = recentEpisodeTags(allEpisodes, 3);

  // A series counts as "new" when its newest episode is new, even if the show
  // itself was uploaded long ago.
  const lastEpisodeAt = new Map<string, number>();
  for (const e of allEpisodes) {
    const at = Date.parse(e.created_at) || 0;
    if (at > (lastEpisodeAt.get(e.title_id) ?? 0)) lastEpisodeAt.set(e.title_id, at);
  }
  const activity = (t: LuoTitle) =>
    Math.max(Date.parse(t.created_at) || 0, lastEpisodeAt.get(t.id) ?? 0);

  const items = [...(q.data ?? [])]
    .filter((t) => matchesVj(t.vj, vj))
    .sort((a, b) => activity(b) - activity(a));

  // Some legacy episode docs have no timestamp at all. For a recently active
  // series we still tag its two newest episode numbers so the badge shows.
  const cutoff = Date.now() - 3 * 24 * 60 * 60 * 1000;
  for (const t of items) {
    if (t.kind !== "series" || freshTags.has(t.id)) continue;
    const eps = allEpisodes.filter((e) => e.title_id === t.id);
    if (!eps.length) continue;
    const untimed = eps.every((e) => !Number.isFinite(Date.parse(e.created_at)));
    if (!untimed || activity(t) < cutoff) continue;
    const numbers = [...new Set(eps.map((e) => e.episode))].sort((a, b) => a - b).slice(-2);
    if (numbers.length) freshTags.set(t.id, numbers);
  }

  // Series that got new episodes in the last 3 days sit on top; every other
  // title appears in exactly one section below (no duplicates across rails).
  const used = new Set<string>();
  const take = (rows: LuoTitle[]) => {
    const out: LuoTitle[] = [];
    for (const t of rows) {
      if (used.has(t.id)) continue;
      used.add(t.id);
      out.push(t);
    }
    return out;
  };

  const updated = take(
    items
      .filter((i) => i.kind === "series" && freshTags.has(i.id))
      .sort((a, b) => (freshTags.get(b.id)?.at(-1) ?? 0) - (freshTags.get(a.id)?.at(-1) ?? 0)),
  );
  const marked = items.filter((i) => i.latest);
  const latest = take(
    (marked.length ? marked : items.filter((i) => i.kind !== "series")).slice(0, 12),
  );
  const movies = take(items.filter((i) => i.kind !== "series"));
  const series = take(items.filter((i) => i.kind === "series"));

  return (
    <div className="space-y-8">
      {language === "luo" && <LuoHero language={language} items={items.filter((t) => t.poster_url || t.backdrop_url).slice(0, 6)} />}
      {q.isLoading && (
        <div className="poster-grid">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="aspect-[3/4] animate-pulse rounded-md bg-muted" />
          ))}
        </div>
      )}

      {!q.isLoading && items.length === 0 && (
        <div className="rounded-2xl bg-foreground/5 p-10 text-center ring-1 ring-border">
          <p className="text-sm text-muted-foreground">
            No titles uploaded yet. Admins can add movies and series from the admin panel.
          </p>
        </div>
      )}

      {[
        { label: "New episodes", rows: updated },
        { label: "Latest", rows: latest },
        { label: "Movies", rows: movies },
        { label: "Series", rows: series },
      ]
        .filter((s) => s.rows.length > 0)
        .map((section) => (
          <section key={section.label}>
            <h2 className="section-title mb-3 sm:mb-4">{section.label}</h2>
            <div className="poster-grid">
              {section.rows.map((item, idx) => {
                const eps = freshTags.get(item.id);
                const vj = vjInfo(item.vj);
                const to = language === "luo" ? "/luo/$id" : language === "teso" ? "/teso/$id" : "/luganda/$id";
                return (
                  <HoverPreview key={item.id} label={item.title} content={() => <UploadPreview item={item} to={to} />}>
                  {(anchor) => (
                  <Link
                    {...anchor}
                    to={to}
                    params={{ id: item.id }}
                    {...(idx === 0 ? { "data-tour": "first-poster" } : {})}
                    className="group block"
                  >
                    <PosterFrame
                      src={item.poster_url}
                      alt={item.title}
                      corner={vj ? { label: vj.name, className: `bg-gradient-to-r ${vj.gradient}` } : null}
                      tag={eps?.length ? { label: `New EP ${eps.join(", ")}`, gold: true } : null}
                      info={[item.kind === "series" ? "Series" : "Movie", item.year].filter(Boolean).join(" · ")}
                    />
                    <PosterText title={item.title} sub={[item.vj ? `VJ ${item.vj}` : null, item.genre].filter(Boolean).join(" · ")} />
                  </Link>
                  )}
                  </HoverPreview>
                );
              })}
            </div>
          </section>
        ))}
    </div>
  );
}
