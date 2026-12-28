import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Star } from "lucide-react";
import { EpisodePanel, MemberCard, PlayDetails, PlayLayout, PlayNotice, SideList, SideRow } from "@/components/youku/PlayLayout";
import { MediaCard } from "@/components/youku/MediaCard";
import { Player } from "@/components/youku/Player";
import { getAudioVariants, getRelated, getTitle } from "@/lib/catalog.functions";
import { sourcesAny, titleAny } from "@/lib/catalog-client";
import { catalogMediaUrl, subtitleUrl } from "@/lib/download";
import { TitleActions } from "@/components/youku/TitleActions";
import { SubscribeGate } from "@/components/youku/SubscribeGate";
import { useSubscription } from "@/hooks/useSubscription";
import { getDetailPath } from "@/lib/moviebox";
import { watchSlug } from "@/lib/watch-links";

const titleQuery = (id: string) =>
  queryOptions({
    queryKey: ["title", id],
    queryFn: () => (typeof window === "undefined" ? getTitle({ data: { id } }) : titleAny(id)),
    staleTime: 5 * 60 * 1000,
  });

const SITE_URL = "https://movie-max.site";
type ShareSearch = { shareTitle?: string; shareDescription?: string; shareImage?: string };

function shareSearch(search: Record<string, unknown>): ShareSearch {
  const text = (value: unknown) =>
    typeof value === "string" && value.trim() ? value.trim().slice(0, 500) : undefined;
  const result: ShareSearch = {};
  const title = text(search["shareTitle"]);
  const description = text(search["shareDescription"]);
  const image = text(search["shareImage"]);
  if (title) result.shareTitle = title;
  if (description) result.shareDescription = description;
  if (image) result.shareImage = image;
  return result;
}

export const Route = createFileRoute("/watch/$id")({
  validateSearch: shareSearch,
  loaderDeps: ({ search }) => search,
  // Bound SSR waiting time — if the catalog is slow, ship the shell fast and
  // let the browser finish loading instead of hanging the first byte.
  loader: ({ context, params }) => context.queryClient.ensureQueryData(titleQuery(params.id)),

  head: ({ params, loaderData }) => {
    if (!loaderData) {
      // Loader skipped (slow upstream) — generic tags; the real tags are
      // applied client-side once the title loads.
      return {
        meta: [
          { title: "Watch — MOVIE MAX" },
          { name: "description", content: "Stream movies and series instantly on MOVIE MAX." },
          { property: "og:title", content: "Watch — MOVIE MAX" },
          { property: "og:description", content: "Stream movies and series instantly on MOVIE MAX." },
          { property: "og:type", content: "video.other" },
          { name: "twitter:card", content: "summary_large_image" },
        ],
      };
    }
    if ((loaderData as { unavailable?: boolean }).unavailable) {
      return {
        meta: [
          { title: "Watch on MOVIE MAX" },
          { name: "description", content: "Stream and download movies and series free on MOVIE MAX." },
          { property: "og:title", content: "Watch on MOVIE MAX" },
          { property: "og:description", content: "Stream and download movies and series on MOVIE MAX." },
          { property: "og:type", content: "video.other" },
          { name: "twitter:card", content: "summary_large_image" },
        ],
        links: [{ rel: "canonical", href: `${SITE_URL}/watch/${params.id}` }],
      };
    }
    const description =
      loaderData.description?.slice(0, 155) ?? `Stream ${loaderData.title} on MOVIE MAX.`;
    const meta: { title?: string; name?: string; property?: string; content?: string }[] = [
      { title: `Watch ${loaderData.title} — MOVIE MAX` },
      { name: "description", content: description },
      { property: "og:title", content: `Watch ${loaderData.title} — MOVIE MAX` },
      { property: "og:description", content: description },
      { property: "og:type", content: "video.other" },
      { name: "twitter:card", content: "summary_large_image" },
    ];
    if (loaderData.backdrop?.startsWith("https://")) {
      meta.push({ property: "og:image", content: loaderData.backdrop });
      meta.push({ name: "twitter:image", content: loaderData.backdrop });
    }
    const canonical = `${SITE_URL}/watch/${watchSlug(loaderData)}`;
    meta.push({ property: "og:url", content: canonical });
    return { meta, links: [{ rel: "canonical", href: canonical }] };
  },
  component: WatchPage,
});

function WatchPage() {
  const { id: watchPath } = Route.useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const loadedTitle = Route.useLoaderData();
  const { data: title, refetch: refetchTitle } = useQuery({
    ...titleQuery(watchPath),
    initialData: loadedTitle,
  });

  // Placeholder returned when the host couldn't reach the catalog — retry client-side.
  const unavailable = !!title && (title as { unavailable?: boolean }).unavailable === true;
  useEffect(() => {
    if (!unavailable) return;
    const t = setTimeout(() => void refetchTitle(), 300);
    return () => clearTimeout(t);
  }, [unavailable, refetchTitle]);

  const ready = !!title && !unavailable;
  const id = ready ? title.id : "";

  // Old shared numeric links keep working, then show the canonical movie name.
  useEffect(() => {
    if (!ready || !title) return;
    const slug = watchSlug(title);
    if (watchPath === slug) return;
    queryClient.setQueryData(["title", slug], title);
    void navigate({ to: "/watch/$id", params: { id: slug }, search: (prev) => prev, replace: true });
  }, [ready, title, watchPath, navigate, queryClient]);

  const [season, setSeason] = useState(0);
  const [episode, setEpisode] = useState(0);
  const [sourceIndex, setSourceIndex] = useState(0);
  const failedDirectSources = useRef(new Set<string>());
  const [theater, setTheater] = useState(false);
  const { canPlay } = useSubscription();

  // Initialise season/episode once the real title arrives.
  useEffect(() => {
    if (!ready || !title) return;
    setSeason(title.seasons[0]?.season ?? 0);
    setEpisode(title.seasons[0] ? 1 : 0);
    setSourceIndex(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, id]);

  // Dubs live on their own subject ids upstream, so the language picker simply
  // swaps which subject we stream from. Default: the original-language one.
  const variants = useQuery({
    queryKey: ["audio-variants", id],
    queryFn: () =>
      getAudioVariants({
        data: { id, title: title?.title ?? "", type: title?.type ?? "movie" },
      }),
    staleTime: 10 * 60 * 1000,
    enabled: ready && !!title?.title,
  });
  const [audioId, setAudioId] = useState<string | null>(null);
  useEffect(() => setAudioId(null), [id]);
  // Never silently replace the clicked title with another dub's subject ID.
  const playId = audioId ?? id;

  const sources = useQuery({
    queryKey: ["sources", playId, season, episode],
    queryFn: () => sourcesAny(playId, season, episode),
    staleTime: 60 * 1000,
    retry: 2,
    enabled: ready && (!title?.seasons.length || (season > 0 && episode > 0)),
  });

  const related = useQuery({
    queryKey: ["related", id],
    queryFn: () =>
      getRelated({
        data: {
          id,
          title: title?.title ?? "",
          genre: title?.genre ?? null,
          type: title?.type ?? "movie",
        },
      }),
    staleTime: 5 * 60 * 1000,
    enabled: ready,
  });

  useEffect(() => {
    const list = sources.data ?? [];
    if (!list.length) return;
    failedDirectSources.current.clear();
    // Start on the closest thing to 720p among real files (never a promo clip).
    let best = list.findIndex((s) => !s.promo);
    if (best < 0) best = 0;
    list.forEach((source, index) => {
      if (source.promo) return;
      if (Math.abs(source.resolution - 720) < Math.abs((list[best]?.resolution ?? 0) - 720)) {
        best = index;
      }
    });
    setSourceIndex(best);
  }, [sources.data]);

  const tryAnotherDirectSource = useCallback(() => {
    const list = sources.data ?? [];
    const current = list[sourceIndex];
    if (current) failedDirectSources.current.add(current.id);
    const next = list.findIndex(
      (source) => !source.promo && !failedDirectSources.current.has(source.id),
    );
    if (next < 0) return false;
    setSourceIndex(next);
    return true;
  }, [sourceIndex, sources.data]);

  const active = sources.data?.[sourceIndex];
  const episodeCount = useMemo(
    () => title?.seasons.find((s) => s.season === season)?.episodes ?? 0,
    [title?.seasons, season],
  );

  const subtitles = (active?.captions ?? []).map((c) => ({
    label: c.label,
    src: subtitleUrl(c.url),
  }));

  // Keep the first signed link per file so a background refetch never reloads the player.
  const fileHints = useRef(new Map<string, string>());
  const hintKey = active ? `${playId}:${season}:${episode}:${active.id}` : "";
  if (active?.url && !fileHints.current.has(hintKey)) fileHints.current.set(hintKey, active.url);
  const playSrc = active
    ? catalogMediaUrl(
        playId,
        season,
        episode,
        active.id,
        active.resolution,
        undefined,
        getDetailPath(playId),
        fileHints.current.get(hintKey),
      )
    : null;
  const loadingStream = sources.isPending;

  const qualityMap = new Map<
    string,
    { id: string; label: string; resolution: number; note: string | null }
  >();
  for (const source of sources.data ?? []) {
    if (source.promo) continue;
    qualityMap.set(source.id, {
      id: source.id,
      label: source.resolution ? `${source.resolution}p` : "Auto",
      resolution: source.resolution,
      note: source.size,
    });
  }
  const qualities = [...qualityMap.values()].sort((a, b) => b.resolution - a.resolution);

  if (!title) {
    return (
      <PlayLayout
        player={<div className="aspect-video w-full animate-pulse bg-muted" />}
        panel={
          <div className="space-y-4">
            <div className="h-7 w-2/3 animate-pulse rounded bg-muted" />
            <div className="h-4 w-1/2 animate-pulse rounded bg-muted" />
            <div className="h-10 w-full animate-pulse rounded bg-muted" />
          </div>
        }
      />
    );
  }

  const others = (related.data ?? []).filter((item) => item.id !== id);
  const beside = others.slice(0, 5);
  const under = others.length > 5 ? others.slice(5, 20) : others;

  return (
    <PlayLayout
      theater={theater}
      player={
        loadingStream ? (
          <div className="aspect-video w-full animate-pulse bg-muted" />
        ) : playSrc ? (
          <div data-watch-player className="relative overflow-hidden bg-black pt-[env(safe-area-inset-top)] lg:pt-0">
            {!canPlay && <SubscribeGate title={title.title} />}
            <Player
              src={canPlay ? playSrc : ""}
              playbackKey={`${playId}:${season}:${episode}`}
              poster={title.backdrop ?? undefined}
              title={title.title}
              subtitles={subtitles}
              fileQualities={qualities}
              activeQuality={active?.id ?? ""}
              onQualityChange={(id) => {
                const index = (sources.data ?? []).findIndex((s) => s.id === id);
                if (index >= 0) setSourceIndex(index);
              }}
              onDirectError={tryAnotherDirectSource}
              theater={theater}
              onTheater={() => setTheater((v) => !v)}
            />
          </div>
        ) : (
          <PlayNotice>A full movie file is not available yet for this title or episode.</PlayNotice>
        )
      }
      panel={
        <>
          <PlayDetails
            title={title.title}
            highlight={
              title.rating ? (
                <span className="flex items-center gap-1 text-foreground/70">
                  <Star className="size-3.5 fill-current text-vip" />
                  {title.rating}
                </span>
              ) : null
            }
            meta={[title.year, title.genre, title.duration, title.country, title.language]}
            description={title.description}
          />

          <TitleActions
            titleId={id}
            titleName={title.title}
            description={title.description}
            cast={title.cast}
            sources={sources.data ?? []}
            downloadName={season > 0 ? `${title.title} S${season}E${episode}` : title.title}
            shareImage={title.backdrop}
            catalogId={playId}
            season={season}
            episode={episode}
            seasons={title.seasons}
          />

          {(variants.data?.length ?? 0) > 1 && (
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <span className="text-xs text-foreground/40">Audio</span>
              {variants.data!.map((variant) => (
                <button
                  key={variant.id}
                  type="button"
                  aria-pressed={variant.id === playId}
                  onClick={() => setAudioId(variant.id)}
                  className={`rounded px-2.5 py-1.5 text-xs transition-colors ${
                    variant.id === playId
                      ? "bg-primary text-primary-foreground"
                      : "bg-foreground/[0.05] text-foreground/60 hover:text-foreground"
                  }`}
                >
                  {variant.original ? "Original" : variant.language}
                </button>
              ))}
            </div>
          )}

          <MemberCard />

          {!!title.seasons.length && (
            <EpisodePanel
              key={`${id}:${season}`}
              seasons={title.seasons.map((s) => ({
                key: String(s.season),
                label: `Season ${s.season}`,
                active: s.season === season,
                onPick: () => {
                  setSeason(s.season);
                  setEpisode(1);
                },
              }))}
              episodes={Array.from({ length: episodeCount }, (_, i) => i + 1).map((ep) => ({
                key: String(ep),
                number: ep,
                active: ep === episode,
                onPick: () => setEpisode(ep),
              }))}
            />
          )}

          <SideList
            title="Related videos"
            items={beside}
            render={(item) => (
              <Link key={item.id} to="/watch/$id" params={{ id: watchSlug(item) }} className="block">
                <SideRow
                  image={item.backdrop ?? item.poster}
                  title={item.title}
                  meta={[item.type === "series" ? "Series" : "Movie", item.year].filter(Boolean).join(" · ")}
                />
              </Link>
            )}
          />
        </>
      }
      below={
        <>
          {!!title.cast.length && (
            <div className="scrollbar-none flex gap-4 overflow-x-auto">
              <span className="grid h-11 shrink-0 place-items-center rounded-full bg-foreground/[0.14] px-6 text-base font-medium text-foreground">
                Cast
              </span>
              {title.cast.map((person) => (
                <span
                  key={`${person.name}-${person.character ?? ""}`}
                  className="flex h-11 shrink-0 items-center gap-2 rounded-full bg-foreground/[0.04] py-0.5 pl-0.5 pr-4 text-base text-foreground/75"
                >
                  <span className="grid size-10 place-items-center overflow-hidden rounded-full bg-muted text-sm">
                    {person.avatar ? (
                      <img src={person.avatar} alt="" width={40} height={40} loading="lazy" className="size-full object-cover" />
                    ) : (
                      person.name.slice(0, 1)
                    )}
                  </span>
                  {person.name}
                </span>
              ))}
            </div>
          )}
          {!!under.length && (
            <section className="mt-6">
              <h2 className="section-title mb-3 sm:mb-4">Recommended for you</h2>
              <div className="poster-grid">
                {under.map((item) => (
                  <MediaCard key={item.id} item={item} block />
                ))}
              </div>
            </section>
          )}
        </>
      }
    />
  );
}
