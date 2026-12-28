import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Star } from "lucide-react";
import { EpisodePanel, MemberCard, PlayDetails, PlayLayout, PlayNotice } from "@/components/youku/PlayLayout";
import { Player } from "@/components/youku/Player";
import { SubscribeGate } from "@/components/youku/SubscribeGate";
import { TitleActions } from "@/components/youku/TitleActions";
import { useSubscription } from "@/hooks/useSubscription";
import { TesoCard } from "@/components/teso/TesoPoster";
import { teso, tesoGenres, tesoPlayable, tesoRating, tesoYear, type TesoSeason, type TesoTitle } from "@/lib/teso-api";

export const Route = createFileRoute("/teso/t/$id")({
  head: () => ({
    meta: [
      { title: "Watch Teso translated movie — MOVIE MAX" },
      { name: "description", content: "Watch and download Teso translated movies and series by your favourite Teso VJs on MOVIE MAX." },
      { property: "og:title", content: "Watch Teso translated movie — MOVIE MAX" },
      { property: "og:description", content: "Teso translated movies and series by Teso VJs." },
      { property: "og:type", content: "video.movie" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: TesoWatch,
});

function TesoWatch() {
  const { id } = Route.useParams();
  const [movie, setMovie] = useState<TesoTitle | null>(null);
  const [related, setRelated] = useState<TesoTitle[]>([]);
  const [seasons, setSeasons] = useState<TesoSeason[]>([]);
  const [season, setSeason] = useState(0);
  const [episodeId, setEpisodeId] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const [theater, setTheater] = useState(false);
  const { canPlay } = useSubscription();

  useEffect(() => {
    setMovie(null); setErr(""); setSeasons([]); setSeason(0); setEpisodeId(null);
    teso<TesoTitle>({ action: "detail", id })
      .then(async (r) => {
        setMovie(r.data);
        setRelated(r.related ?? []);
        if (r.data.content_type === "series") {
          const s = await teso<TesoSeason[]>({ action: "seasons", series_id: id }).catch(() => ({ data: [] as TesoSeason[] }));
          setSeasons(s.data.filter((x) => x.episodes.length).sort((a, b) => a.season_number - b.season_number));
        }
      })
      .catch((e: Error) => setErr(e.message === "Not found" ? "This title is no longer available" : e.message));
  }, [id]);

  const isSeries = movie?.content_type === "series";
  const eps = useMemo(() => [...(seasons[season]?.episodes ?? [])].sort((a, b) => a.episode_number - b.episode_number), [seasons, season]);
  const current = eps.find((e) => e.id === episodeId) ?? eps[0] ?? null;
  const src = (isSeries ? tesoPlayable(current?.video_url) : tesoPlayable(movie?.video_url)) ?? "";
  const sn = seasons[season]?.season_number ?? 1;
  const next = () => {
    const i = eps.findIndex((e) => e.id === current?.id);
    if (eps[i + 1]) setEpisodeId(eps[i + 1]!.id);
  };

  if (err || !movie)
    return (
      <PlayLayout
        player={<div className={`aspect-video w-full bg-muted ${err ? "" : "animate-pulse"}`} />}
        panel={
          err ? (
            <p className="text-sm text-muted-foreground">{err}</p>
          ) : (
            <div className="h-7 w-2/3 animate-pulse rounded bg-muted" />
          )
        }
      />
    );

  return (
    <PlayLayout
      theater={theater}
      player={
        src ? (
          <div data-watch-player className="relative overflow-hidden bg-black">
            {!canPlay && <SubscribeGate title={movie.title.trim()} />}
            <Player
              src={canPlay ? src : ""}
              poster={movie.poster_url}
              title={movie.title.trim()}
              theater={theater}
              onTheater={() => setTheater((v) => !v)}
              {...(isSeries ? { onNext: next } : {})}
            />
          </div>
        ) : (
          <PlayNotice>{isSeries ? "No episodes have been added yet." : "This title isn't available to play right now"}</PlayNotice>
        )
      }
      panel={
        <>
          <PlayDetails
            title={`${movie.title.trim()}${isSeries && current ? ` · S${sn} E${current.episode_number}` : ""}`}
            highlight={
              <span className="flex items-center gap-1 text-foreground/70">
                <Star className="size-3.5 fill-current text-vip" /> {tesoRating(movie)}
              </span>
            }
            meta={[movie.vj_name, "Teso", tesoYear(movie), movie.duration ? `${movie.duration} min` : null, ...tesoGenres(movie)]}
            description={movie.description}
          />
          <TitleActions
            titleId={`teso-${id}`}
            titleName={movie.title.trim()}
            description={movie.description ?? ""}
            cast={[]}
            sources={src ? [{ id: current?.id ?? id, url: src, resolution: 720, codec: null, size: null, captions: [] }] : []}
            downloadName={isSeries && current ? `${movie.title.trim()} S${sn}E${current.episode_number}` : movie.title.trim()}
            shareImage={movie.poster_url}
            blobDownload
          />
          <MemberCard />
          {isSeries && seasons.length > 0 && (
            <EpisodePanel
              key={`${id}:${season}`}
              seasons={seasons.map((s, i) => ({
                key: s.id,
                label: `Season ${s.season_number}`,
                active: i === season,
                onPick: () => {
                  setSeason(i);
                  setEpisodeId(null);
                },
              }))}
              episodes={eps.map((e) => ({
                key: e.id,
                number: e.episode_number,
                active: current?.id === e.id,
                disabled: !tesoPlayable(e.video_url),
                onPick: () => setEpisodeId(e.id),
              }))}
            />
          )}
        </>
      }
      below={
        !!related.length && (
          <section>
            <h2 className="section-title mb-3 sm:mb-4">Recommended for you</h2>
            <div className="poster-grid">
              {related.map((m) => <TesoCard key={m.id} item={m} block />)}
            </div>
          </section>
        )
      }
    />
  );
}
