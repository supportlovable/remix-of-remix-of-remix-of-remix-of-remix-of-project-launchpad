import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { vjInfo } from "@/lib/vj";
import { listLatestTitles, LANG_LABEL, type LuoLanguage } from "@/lib/luo";
import { loadLatestPicks } from "@/lib/latest";
import { HoverPreview } from "@/components/youku/HoverPreview";
import { UploadPreview } from "@/components/youku/UploadPreview";
import { PosterFrame, PosterText } from "@/components/youku/PosterCard";

const ROUTE = { luo: "/luo/$id", luganda: "/luganda/$id", teso: "/teso/$id" } as const;

/** Home rail: titles the admin marked "Latest" across Luo, Luganda and Teso. */
export function LatestUploads() {
  const q = useQuery({
    queryKey: ["luo-titles", "latest"],
    queryFn: () => listLatestTitles(24),
    staleTime: 30_000,
  });
  const external = useQuery({ queryKey: ["latest-catalog"], queryFn: loadLatestPicks, staleTime: 30_000, refetchInterval: 30_000 });
  const items = (q.data ?? []).filter((t) => t.language in ROUTE);
  const catalog = external.data ?? [];
  if (!items.length && !catalog.length) return null;
  return (
    <section className="mt-6 lg:mt-8">
      <h2 className="section-title mb-3 sm:mb-4">Latest</h2>
      <div className="scrollbar-none flex gap-2 overflow-x-auto pb-2 pr-3 sm:gap-3">
        {catalog.map((t) => (
          <Link key={t.key} to={t.href} className="group block w-[30%] shrink-0 sm:w-[168px]">
            <PosterFrame
              src={t.poster}
              alt={t.title}
              eager={false}
              corner={{
                label: t.tag,
                ...(t.source === "narabox" ? { className: `bg-gradient-to-r ${vjInfo(t.tag)?.gradient ?? "bg-primary"}` } : {}),
              }}
            />
            <PosterText title={t.title} />
          </Link>
        ))}
        {items.map((t) => {
          const vj = vjInfo(t.vj);
          return (
            <HoverPreview key={t.id} label={t.title} content={() => <UploadPreview item={t} to={ROUTE[t.language as LuoLanguage]} />}>
              {(anchor) => (
                <Link {...anchor} to={ROUTE[t.language as LuoLanguage]} params={{ id: t.id }} className="group block w-[30%] shrink-0 sm:w-[168px]">
                  <PosterFrame
                    src={t.poster_url}
                    alt={t.title}
                    eager={false}
                    corner={vj ? { label: vj.name, className: `bg-gradient-to-r ${vj.gradient}` } : null}
                    tag={{ label: LANG_LABEL[t.language as LuoLanguage] }}
                    info={[t.kind === "series" ? "Series" : "Movie", t.year].filter(Boolean).join(" · ")}
                  />
                  <PosterText title={t.title} sub={t.genre} />
                </Link>
              )}
            </HoverPreview>
          );
        })}
      </div>
    </section>
  );
}
