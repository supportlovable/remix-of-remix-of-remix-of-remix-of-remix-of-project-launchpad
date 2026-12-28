import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Play, Star } from "lucide-react";
import { useState } from "react";
import { useSubscription } from "@/hooks/useSubscription";
import { sourcesAny, titleAny } from "@/lib/catalog-client";
import { catalogMediaUrl } from "@/lib/download";
import { getDetailPath, type CatalogItem } from "@/lib/moviebox";
import { watchSlug } from "@/lib/watch-links";

/** Uses the same account playback permission and full-file relay as the watch page. */
export function MoviePreview({ item }: { item: CatalogItem }) {
  const { canPlay } = useSubscription();
  const [failed, setFailed] = useState(false);
  const details = useQuery({ queryKey: ["hover-title", item.id], queryFn: () => titleAny(item.id), staleTime: 300_000 });
  const season = details.data?.seasons[0]?.season ?? 0;
  const episode = season ? 1 : 0;
  const sources = useQuery({
    queryKey: ["sources", item.id, season, episode],
    queryFn: () => sourcesAny(item.id, season, episode),
    staleTime: 30_000,
    enabled: canPlay && !!details.data && !item.appointmentDate,
  });
  const source = sources.data?.filter((s) => !s.promo).sort((a, b) => Math.abs(a.resolution - 480) - Math.abs(b.resolution - 480))[0];
  const src = canPlay && source && !failed ? catalogMediaUrl(item.id, season, episode, source.id, source.resolution, undefined, getDetailPath(item.id), source.url) : null;
  return <>
    <div className="relative aspect-video overflow-hidden bg-background">
      {src ? <video aria-label={`Video preview of ${item.title}`} src={src} autoPlay muted playsInline loop preload="none" poster={item.backdrop ?? item.poster ?? undefined} className="size-full object-cover" onError={() => setFailed(true)} /> : (item.backdrop || item.poster) ? <img src={item.backdrop ?? item.poster ?? ""} alt="" width={640} height={360} className="size-full object-cover" /> : null}
      <span className="absolute bottom-2 left-3 rounded-sm bg-background/80 px-2 py-1 text-[10px] font-semibold text-foreground">{src ? "Now previewing · Muted" : "MOVIE MAX"}</span>
    </div>
    <div className="p-4">
      <h3 className="text-base font-bold text-foreground">{item.title}</h3>
      <p className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">{item.rating && <span className="inline-flex items-center gap-1 text-vip"><Star className="size-3 fill-current" />{item.rating}</span>}{item.year}<span>{item.type === "series" ? "Series" : "Movie"}</span></p>
      <p className="mt-2 text-xs text-muted-foreground">{item.genre}</p>
      {details.data?.description && <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-foreground/75">{details.data.description}</p>}
      <Link to="/watch/$id" params={{ id: watchSlug(item) }} className="mt-4 flex h-10 items-center justify-center gap-2 rounded-md bg-brand text-sm font-semibold text-brand-foreground hover:brightness-110"><Play className="size-4 fill-current" />Play now</Link>
      {!canPlay && <p className="mt-2 text-center text-[10px] text-muted-foreground">Sign in with an active subscription to preview.</p>}
    </div>
  </>;
}