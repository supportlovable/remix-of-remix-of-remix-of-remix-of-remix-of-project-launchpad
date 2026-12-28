import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { EpisodePanel, MemberCard, PlayDetails, PlayLayout, PlayNotice, SideList, SideRow } from "@/components/youku/PlayLayout";
import { PosterFrame, PosterText } from "@/components/youku/PosterCard";
import { Player } from "@/components/youku/Player";
import { getLuoTitle, listEpisodes, listLuoTitles, type LuoLanguage } from "@/lib/luo";
import { SubscribeGate } from "@/components/youku/SubscribeGate";
import { useSubscription } from "@/hooks/useSubscription";
import { TitleActions } from "@/components/youku/TitleActions";
import { vjInfo } from "@/lib/vj";

export function LuoWatch({ id, language }: { id: string; language: LuoLanguage }) {
  const title = useQuery({ queryKey: ["luo-title", id], queryFn: () => getLuoTitle(id) });
  const isSeries = title.data?.kind === "series";
  const episodes = useQuery({
    queryKey: ["luo-episodes", id],
    queryFn: () => listEpisodes(id),
    enabled: !!isSeries,
  });
  const siblings = useQuery({
    queryKey: ["luo-library", language],
    queryFn: () => listLuoTitles(language),
    staleTime: 5 * 60 * 1000,
  });

  const [episodeId, setEpisodeId] = useState<string | null>(null);
  const [season, setSeason] = useState<number | null>(null);
  const [theater, setTheater] = useState(false);
  const { canPlay } = useSubscription();

  const eps = episodes.data ?? [];
  const seasons = useMemo(
    () => Array.from(new Set(eps.map((e) => e.season))).sort((a, b) => a - b),
    [eps],
  );

  useEffect(() => {
    if (season == null && seasons.length) setSeason(seasons[0]!);
  }, [season, seasons]);

  const seasonEps = useMemo(
    () => eps.filter((e) => (season == null ? true : e.season === season)).sort((a, b) => a.episode - b.episode),
    [eps, season],
  );

  const current = useMemo(
    () => seasonEps.find((e) => e.id === episodeId) ?? seasonEps[0] ?? null,
    [seasonEps, episodeId],
  );

  const data = title.data;
  const rawSrc = isSeries ? (current?.video_url ?? "") : (data?.video_url ?? "");

  const related = useMemo(
    () =>
      (() => {
        const all = (siblings.data ?? []).filter((t) => t.id !== id);
        const g = (data?.genre ?? "").toLowerCase();
        const sameGenre = g
          ? all.filter((t) => (t.genre ?? "").toLowerCase() === g && t.kind === data?.kind)
          : [];
        const sameKind = all.filter((t) => t.kind === data?.kind && !sameGenre.includes(t));
        const pool = [...sameGenre, ...sameKind, ...all.filter((t) => t.kind !== data?.kind)];
        // Stable per-title rotation so each page shows a different mix.
        let seed = 0;
        for (const ch of id) seed = (seed * 31 + ch.charCodeAt(0)) % 100000;
        const offset = pool.length > 18 ? seed % pool.length : 0;
        return [...pool.slice(offset), ...pool.slice(0, offset)];
      })()
        .slice(0, 18)
        .map((t) => ({
          id: t.id,
          title: t.title,
          poster: t.poster_url ?? "",
          type: (t.kind === "series" ? "series" : "movie") as "series" | "movie",
          year: t.year ? String(t.year) : null,
          genre: t.genre,
          rating: null,
          vj: t.vj ?? null,
        })),
    [siblings.data, id, data?.genre, data?.kind],
  );

  const nextEpisode = () => {
    if (!current) return;
    const i = seasonEps.findIndex((e) => e.id === current.id);
    const next = seasonEps[i + 1];
    if (next) setEpisodeId(next.id);
  };

  const languageName = language === "luo" ? "Luo" : language === "teso" ? "Teso" : "Luganda";

  if (title.isLoading || !data)
    return (
      <PlayLayout
        player={<div className={`aspect-video w-full bg-muted ${title.isLoading ? "animate-pulse" : ""}`} />}
        panel={
          title.isLoading ? (
            <div className="h-7 w-2/3 animate-pulse rounded bg-muted" />
          ) : (
            <p className="text-sm text-muted-foreground">This title is not available.</p>
          )
        }
      />
    );

  return (
    <PlayLayout
      theater={theater}
      player={
        rawSrc ? (
          <div data-watch-player className="relative overflow-hidden bg-black">
            {!canPlay && <SubscribeGate title={data.title} />}
            <Player
              src={canPlay ? rawSrc : ""}
              poster={data.backdrop_url ?? data.poster_url ?? undefined}
              title={data.title}
              theater={theater}
              onTheater={() => setTheater((v) => !v)}
              {...(isSeries ? { onNext: nextEpisode } : {})}
            />
          </div>
        ) : (
          <PlayNotice>No video link added for this title yet.</PlayNotice>
        )
      }
      panel={
        <>
          <PlayDetails
            title={`${data.title}${isSeries && current ? ` · S${current.season} E${current.episode}` : ""}`}
            highlight={<span className="text-foreground/70">{languageName}</span>}
            meta={[data.vj ? `VJ ${data.vj}` : null, data.year, data.genre]}
            description={data.description}
          />

          <TitleActions
            titleId={id}
            titleName={data.title}
            description={data.description}
            cast={[]}
            sources={
              rawSrc
                ? [{ id: current?.id ?? id, url: rawSrc, resolution: 720, codec: null, size: null, captions: [] }]
                : []
            }
            downloadName={isSeries && current ? `${data.title} S${current.season}E${current.episode}` : data.title}
            shareImage={data.poster_url ?? data.backdrop_url}
            blobDownload
          />

          <MemberCard />

          {isSeries && eps.length > 0 && (
            <EpisodePanel
              key={`${id}:${season}`}
              seasons={seasons.map((s) => ({
                key: String(s),
                label: `Season ${s}`,
                active: s === season,
                onPick: () => {
                  setSeason(s);
                  setEpisodeId(null);
                },
              }))}
              episodes={seasonEps.map((e) => ({
                key: e.id,
                number: e.episode,
                active: current?.id === e.id,
                ...(e.name ? { title: e.name } : {}),
                onPick: () => setEpisodeId(e.id),
              }))}
            />
          )}

          <SideList
            title="Related videos"
            items={related.slice(0, 5)}
            render={(item) => (
              <Link
                key={item.id}
                to={language === "luo" ? "/luo/$id" : language === "teso" ? "/teso/$id" : "/luganda/$id"}
                params={{ id: item.id }}
                className="block"
              >
                <SideRow image={item.poster} title={item.title} meta={[item.year, item.genre].filter(Boolean).join(" · ")} />
              </Link>
            )}
          />
        </>
      }
      below={
        !!related.length && (
          <section>
            <h2 className="section-title mb-3 sm:mb-4">Recommended for you</h2>
            <RelatedGrid items={related.length > 5 ? related.slice(5) : related} language={language} />
          </section>
        )
      }
    />
  );
}

type RelatedItem = {
  id: string;
  title: string;
  poster: string;
  type: "series" | "movie";
  year: string | null;
  genre: string | null;
  vj?: string | null;
};

/** Grid of related posters, reused for the mobile and desktop placements. */
function RelatedGrid({ items, language }: { items: RelatedItem[]; language: LuoLanguage }) {
  return (
    <div className="poster-grid">
      {items.map((item) => (
        <Link
          key={item.id}
          to={language === "luo" ? "/luo/$id" : language === "teso" ? "/teso/$id" : "/luganda/$id"}
          params={{ id: item.id }}
          className="block"
        >
          <MediaCardShell
            poster={item.poster}
            label={item.title}
            badge={item.type === "series" ? "Series" : "Movie"}
            vj={item.vj ?? null}
            meta={[item.year, item.genre].filter(Boolean).join(" · ")}
          />
        </Link>
      ))}
    </div>
  );
}

/** Poster tile that matches the catalogue cards but links inside the Luo pages. */
export function MediaCardShell({
  poster,
  label,
  badge,
  meta,
  vj,
}: {
  poster: string;
  label: string;
  badge: string;
  meta: string;
  vj?: string | null;
}) {
  const tag = vjInfo(vj);
  return (
    <div className="group">
      <PosterFrame
        src={poster}
        alt={label}
        eager={false}
        corner={tag ? { label: tag.name, className: `bg-gradient-to-r ${tag.gradient}` } : null}
        info={badge}
      />
      <PosterText title={label} sub={meta} />
    </div>
  );
}
