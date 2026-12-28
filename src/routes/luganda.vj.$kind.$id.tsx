import { useMemo, useState } from "react";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { queryOptions, useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { getNaraboxPage, getNaraboxTitle } from "@/lib/narabox.functions";
import { cleanNaraboxTitle, firstPlayableEpisode, type NaraboxKind } from "@/lib/narabox";
import { EpisodePanel, MemberCard, PlayDetails, PlayLayout, PlayNotice, SideList, SideRow } from "@/components/youku/PlayLayout";
import { Player } from "@/components/youku/Player";
import { SubscribeGate } from "@/components/youku/SubscribeGate";
import { TitleActions } from "@/components/youku/TitleActions";
import { MediaCardShell } from "@/components/luo/LuoWatch";
import { useSubscription } from "@/hooks/useSubscription";
import { vjInfo } from "@/lib/vj";

const titleQuery = (kind: NaraboxKind, id: string) =>
  queryOptions({ queryKey: ["narabox-title", kind, id], queryFn: () => getNaraboxTitle({ data: { kind, id } }), staleTime: 60_000 });
function parseKind(kind: string): NaraboxKind {
  if (kind !== "movies" && kind !== "tv-shows") throw notFound();
  return kind;
}

export const Route = createFileRoute("/luganda/vj/$kind/$id")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(titleQuery(parseKind(params.kind), params.id)),
  head: ({ loaderData }) => {
    const name = loaderData ? cleanNaraboxTitle(loaderData.title) : "Luganda title";
    const title = `${name} in Luganda — Watch on MOVIE MAX`;
    const description = loaderData?.description?.slice(0, 160) || "Watch Luganda translated movies and series on MOVIE MAX.";
    const image = loaderData?.backdrop?.startsWith("https://") ? loaderData.backdrop : null;
    return {
      meta: [
        { title }, { name: "description", content: description },
        { property: "og:title", content: title }, { property: "og:description", content: description },
        { property: "og:type", content: "video.movie" }, { name: "twitter:card", content: "summary_large_image" },
        ...(image ? [{ property: "og:image", content: image }, { name: "twitter:image", content: image }] : []),
      ],
    };
  },
  component: NaraboxWatch,
});

function NaraboxWatch() {
  const { kind: rawKind, id } = Route.useParams();
  const kind = parseKind(rawKind);
  const { data } = useSuspenseQuery(titleQuery(kind, id));
  const isSeries = kind === "tv-shows";
  const name = cleanNaraboxTitle(data.title);
  const [season, setSeason] = useState<number | null>(null);
  const [episodeId, setEpisodeId] = useState<number | null>(null);
  const [theater, setTheater] = useState(false);
  const { canPlay } = useSubscription();

  const seasons = [...(data.seasons ?? [])].sort((a, b) => a.number - b.number);
  const start = firstPlayableEpisode(seasons);
  const activeSeason = seasons.find((s) => s.number === (season ?? start?.season)) ?? seasons[0];
  const seasonEps = [...(activeSeason?.episodes ?? [])].sort((a, b) => a.number - b.number);
  const current =
    seasonEps.find((e) => e.id === (episodeId ?? start?.episodeId)) ?? seasonEps.find((e) => !!e.videoUrl) ?? seasonEps[0];
  const src = (isSeries ? current?.videoUrl : data.videoUrl) ?? "";
  const playable = !!src && data.is_playable !== false;
  const tag = vjInfo(data.vj);

  const siblings = useQuery({
    queryKey: ["narabox-related", kind],
    queryFn: () => getNaraboxPage({ data: { kind, page: 1 } }),
    staleTime: 5 * 60_000,
  });
  const related = useMemo(() => {
    const pool = (siblings.data?.data ?? []).filter((t) => String(t.id) !== id);
    const same = pool.filter((t) => t.genre.some((g) => data.genre.includes(g)));
    return [...same, ...pool.filter((t) => !same.includes(t))].slice(0, 18);
  }, [siblings.data, id, data.genre]);

  const nextEpisode = () => {
    const i = seasonEps.findIndex((e) => e.id === current?.id);
    const next = seasonEps.slice(i + 1).find((e) => !!e.videoUrl);
    if (next) setEpisodeId(next.id);
  };

  const card = (t: (typeof related)[number]) => (
    <Link key={t.id} to="/luganda/vj/$kind/$id" params={{ kind, id: String(t.id) }} className="block">
      <MediaCardShell
        poster={t.thumbnail ?? ""}
        label={cleanNaraboxTitle(t.title)}
        badge={isSeries ? "Series" : "Movie"}
        vj={t.vj}
        meta={[t.releaseDate?.slice(0, 4), t.genre[0]].filter(Boolean).join(" · ")}
      />
    </Link>
  );
  const under = related.length > 5 ? related.slice(5) : related;

  return (
    <PlayLayout
      theater={theater}
      player={
        playable ? (
          <div data-watch-player className="relative overflow-hidden bg-black">
            {!canPlay && <SubscribeGate title={name} />}
            <Player
              src={canPlay ? src : ""}
              poster={data.backdrop ?? data.thumbnail ?? undefined}
              title={name}
              theater={theater}
              onTheater={() => setTheater((v) => !v)}
              {...(isSeries ? { onNext: nextEpisode } : {})}
            />
          </div>
        ) : (
          <PlayNotice>{isSeries ? "New episodes of this series are coming soon." : "This movie is coming soon."}</PlayNotice>
        )
      }
      panel={
        <>
          <PlayDetails
            title={`${name}${isSeries && current && activeSeason ? ` · S${activeSeason.number} E${current.number}` : ""}`}
            highlight={
              tag ? (
                <span className={`rounded bg-gradient-to-r px-1.5 py-0.5 text-[11px] font-bold uppercase text-foreground ${tag.gradient}`}>
                  {tag.name}
                </span>
              ) : null
            }
            meta={["Luganda", data.releaseDate?.slice(0, 4), data.genre.join(", ")]}
            description={data.description}
          />

          <TitleActions
            titleId={`narabox-${kind}-${id}`}
            titleName={name}
            description={data.description}
            cast={[]}
            sources={
              playable && data.downloadEnabled !== false
                ? [{ id: String(current?.id ?? id), url: src, resolution: 720, codec: null, size: null, captions: [] }]
                : []
            }
            downloadName={isSeries && current && activeSeason ? `${name} S${activeSeason.number}E${current.number}` : name}
            shareImage={data.thumbnail ?? data.backdrop}
            blobDownload
          />

          <MemberCard />

          {isSeries && seasonEps.length > 0 && (
            <EpisodePanel
              key={`${id}:${activeSeason?.number}`}
              seasons={seasons.map((s) => ({
                key: String(s.id),
                label: `Season ${s.number}`,
                active: s.number === activeSeason?.number,
                onPick: () => {
                  setSeason(s.number);
                  setEpisodeId(null);
                },
              }))}
              episodes={seasonEps.map((e) => ({
                key: String(e.id),
                number: e.number,
                active: current?.id === e.id,
                disabled: !e.videoUrl,
                title: e.videoUrl ? e.title || `Episode ${e.number}` : "Coming soon",
                onPick: () => setEpisodeId(e.id),
              }))}
            />
          )}

          <SideList
            title="Related videos"
            items={related.slice(0, 5)}
            render={(t) => (
              <Link key={t.id} to="/luganda/vj/$kind/$id" params={{ kind, id: String(t.id) }} className="block">
                <SideRow image={t.thumbnail} title={cleanNaraboxTitle(t.title)} meta={t.releaseDate?.slice(0, 4) ?? ""} />
              </Link>
            )}
          />
        </>
      }
      below={
        !!under.length && (
          <section>
            <h2 className="section-title mb-3 sm:mb-4">Recommended for you</h2>
            <div className="poster-grid">{under.map(card)}</div>
          </section>
        )
      }
    />
  );
}
