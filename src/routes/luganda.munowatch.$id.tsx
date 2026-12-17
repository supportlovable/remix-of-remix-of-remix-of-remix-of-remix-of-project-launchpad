import { useState } from "react";
import { createFileRoute, Link, notFound, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { queryOptions, useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft, ShieldCheck, Star } from "lucide-react";
import { getMunowatchTitle } from "@/lib/munowatch.functions";
import { compactMovieGrid } from "@/lib/narabox";
import { Sidebar } from "@/components/youku/Sidebar";
import { TopBar } from "@/components/youku/TopBar";
import { MobileNav } from "@/components/youku/MobileNav";
import { Player } from "@/components/youku/Player";
import { SubscribeGate } from "@/components/youku/SubscribeGate";
import { TitleActions } from "@/components/youku/TitleActions";
import { MediaCardShell } from "@/components/luo/LuoWatch";
import { Button } from "@/components/ui/button";
import { useSubscription } from "@/hooks/useSubscription";
import { vjInfo } from "@/lib/vj";

const titleQuery = (id: string) =>
  queryOptions({ queryKey: ["munowatch-title", id], queryFn: () => getMunowatchTitle({ data: { id } }), staleTime: 60_000 });

export const Route = createFileRoute("/luganda/munowatch/$id")({
  loader: ({ context, params }) => {
    if (!/^\d{1,12}$/.test(params.id)) throw notFound();
    return context.queryClient.ensureQueryData(titleQuery(params.id));
  },
  head: ({ loaderData }) => {
    const name = loaderData?.title ?? "Luganda title";
    const title = `${name} in Luganda — Watch on MOVIE MAX`;
    const description = loaderData?.description?.slice(0, 160) || "Watch Luganda translated movies and series on MOVIE MAX.";
    const image = loaderData?.poster?.startsWith("https://") ? loaderData.poster : null;
    return {
      meta: [
        { title }, { name: "description", content: description },
        { property: "og:title", content: title }, { property: "og:description", content: description },
        { property: "og:type", content: "video.movie" }, { name: "twitter:card", content: "summary_large_image" },
        ...(image ? [{ property: "og:image", content: image }, { name: "twitter:image", content: image }] : []),
        ...(loaderData ? [] : [{ name: "robots", content: "noindex" }]),
      ],
    };
  },
  errorComponent: MunowatchError,
  notFoundComponent: () => <Shell><p className="mt-6 text-sm text-muted-foreground">This title could not be found.</p></Shell>,
  component: MunowatchWatch,
});

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <Sidebar />
      <div className="lg:pl-[var(--sidebar-w)]">
        <div className="relative h-[56px] lg:h-14"><TopBar /></div>
        <main className="px-3 pb-28 sm:px-4 lg:px-8 lg:pb-16">
          <Link to="/luganda" className="mt-2 inline-flex items-center gap-1.5 text-[13px] text-muted-foreground transition-colors hover:text-foreground">
            <ArrowLeft className="size-4" /> Back to Luganda
          </Link>
          {children}
        </main>
      </div>
      <MobileNav />
    </div>
  );
}

function MunowatchError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <Shell>
      <div role="alert" className="mt-6 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
        <p>This title could not load right now.</p>
        <Button variant="outline" onClick={() => { void router.invalidate(); reset(); }}>Retry</Button>
      </div>
    </Shell>
  );
}

function MunowatchWatch() {
  const { id } = Route.useParams();
  const { data } = useSuspenseQuery(titleQuery(id));
  const [episodeId, setEpisodeId] = useState<number | null>(null);
  const [theater, setTheater] = useState(false);
  const { canPlay } = useSubscription();
  const isSeries = data.episodes.length > 1;
  const episodeIndex = data.episodes.findIndex((e) => e.id === episodeId);
  // Each episode is loaded through its own preview so its own play rule applies.
  const episode = useQuery({ ...titleQuery(String(episodeId ?? "")), enabled: episodeId !== null && episodeId !== data.id });
  const active = episodeId !== null && episodeId !== data.id ? episode.data : data;
  const src = active?.playbackUrl ?? "";
  const tag = vjInfo(data.vj);
  const current = episodeIndex >= 0 ? data.episodes[episodeIndex] : undefined;

  const nextEpisode = () => {
    const next = data.episodes[(episodeIndex < 0 ? 0 : episodeIndex) + 1];
    if (next) setEpisodeId(next.id);
  };

  const relatedGrid = (
    <div className={compactMovieGrid}>
      {data.related.map((t) => (
        <Link key={t.id} to="/luganda/munowatch/$id" params={{ id: String(t.id) }} className="block">
          <MediaCardShell poster={t.poster ?? ""} label={t.title} badge={t.series ? "Series" : "Movie"} vj={t.vj} meta={t.genre[0] ?? ""} />
        </Link>
      ))}
    </div>
  );

  return (
    <Shell>
      <div className={`mt-3 flex flex-col gap-6 ${theater ? "" : "lg:flex-row"}`}>
        <div className="min-w-0 flex-1">
          {episode.isFetching ? (
            <div className="aspect-video w-full animate-pulse rounded-[1.25rem] bg-card" />
          ) : src ? (
            <div className="relative overflow-hidden rounded-[1.25rem] bg-black">
              {!canPlay && <SubscribeGate title={data.title} />}
              <Player
                src={canPlay ? src : ""}
                poster={active?.poster ?? data.poster ?? undefined}
                title={data.title}
                theater={theater}
                onTheater={() => setTheater((v) => !v)}
                {...(isSeries ? { onNext: nextEpisode } : {})}
              />
            </div>
          ) : (
            <div className="grid aspect-video w-full place-items-center rounded-[1.25rem] bg-card px-6 text-center text-sm text-muted-foreground">
              {episode.isError ? "This episode could not load. Please try again." : "This title is not available to play yet."}
            </div>
          )}

          <h1 className="mt-4 text-xl font-black tracking-tight text-foreground sm:text-2xl">
            {data.title}{current ? ` · ${current.title || `Episode ${episodeIndex + 1}`}` : ""}
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-[12px] text-muted-foreground">
            {tag && (
              <span className={`inline-flex items-center gap-1 rounded-full bg-gradient-to-r px-2 py-0.5 font-black uppercase text-white ${tag.gradient}`}>
                <ShieldCheck className="size-3" /> {tag.name}
              </span>
            )}
            <span className="flex items-center gap-1 text-foreground"><Star className="size-3.5 fill-current text-vip" />{data.language || "Luganda"}</span>
            {[data.release, data.duration, data.genre.join(", ")].filter(Boolean).map((bit) => <span key={String(bit)}>· {bit}</span>)}
          </div>

          <TitleActions
            titleId={`munowatch-${active?.id ?? data.id}`}
            titleName={data.title}
            description={data.description}
            cast={[]}
            sources={src ? [{ id: String(active?.id ?? data.id), url: src, resolution: 720, codec: null, size: null, captions: [] }] : []}
            downloadName={current ? `${data.title} ${current.title || `Episode ${episodeIndex + 1}`}` : data.title}
            shareImage={data.poster}
            blobDownload
          />

          {!!data.related.length && (
            <section className="mt-8 hidden lg:block">
              <h2 className="mb-3 text-lg font-bold text-foreground">You may also like</h2>
              {relatedGrid}
            </section>
          )}
        </div>

        {isSeries && (
          <aside className="w-full shrink-0 lg:w-[320px]">
            <h2 className="text-sm font-bold uppercase tracking-wide text-foreground">Episodes</h2>
            <div className="mt-3 grid grid-cols-5 gap-2 sm:grid-cols-6 lg:grid-cols-5">
              {data.episodes.map((e, i) => (
                <button
                  key={e.id}
                  type="button"
                  title={e.title || `Episode ${i + 1}`}
                  onClick={() => setEpisodeId(e.id)}
                  className={`h-9 rounded text-xs font-semibold ring-1 transition ${
                    (episodeId ?? data.id) === e.id ? "bg-brand text-brand-foreground ring-brand" : "bg-card text-muted-foreground ring-border hover:text-foreground"
                  }`}
                >
                  {i + 1}
                </button>
              ))}
            </div>
          </aside>
        )}

        {!!data.related.length && (
          <section className="lg:hidden">
            <h2 className="mb-3 text-lg font-bold text-foreground">You may also like</h2>
            {relatedGrid}
          </section>
        )}
      </div>
    </Shell>
  );
}
