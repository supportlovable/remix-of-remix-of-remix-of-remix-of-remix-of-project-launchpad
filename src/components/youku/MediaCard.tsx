import { Link } from "@tanstack/react-router";
import type { CatalogItem } from "@/lib/moviebox";
import { watchSlug } from "@/lib/watch-links";
import { HoverPreview, type HoverAnchorProps } from "./HoverPreview";
import { MoviePreview } from "./MoviePreview";
import { PosterFrame, PosterText } from "./PosterCard";

export function MediaCard({
  item,
  block = false,
  rank,
  priority = false,
  to,
  tag,
}: {
  item: CatalogItem;
  block?: boolean;
  rank?: number;
  priority?: boolean;
  /** Override the destination (e.g. a Luo / Luganda library page). */
  to?: string;
  /** Small corner badge, e.g. LUO or LUGANDA. */
  tag?: { label: string };
}) {
  // Top-left ribbon, as Youku shows rankings, dates and review scores.
  const ribbon =
    typeof rank === "number"
      ? { label: "TOP", value: String(rank) }
      : item.appointmentDate
        ? {
            label: new Date(item.appointmentDate).toLocaleString("en-US", { month: "short", timeZone: "UTC" }),
            value: String(new Date(item.appointmentDate).getUTCDate()),
          }
        : item.rating
          ? { label: "IMDb", value: String(item.rating) }
          : null;
  const card = (anchor?: HoverAnchorProps) => (
    <Link
      {...anchor}
      to={(to ?? "/watch/$id") as "/watch/$id"}
      params={{ id: to ? item.id : watchSlug(item) }}
      aria-label={item.title}
      className={`group block ${block ? "w-full" : "w-[calc((100vw-3rem)/3)] shrink-0 sm:w-[168px]"}`}
    >
      <PosterFrame
        src={item.poster}
        alt={item.title}
        priority={priority}
        ribbon={ribbon}
        tag={tag ? { label: tag.label } : item.appointmentDate ? { label: "Soon" } : null}
        info={
          item.appointmentDate
            ? item.booked
              ? `${item.booked.toLocaleString()} booked`
              : null
            : [item.type === "series" ? "Series" : "Movie", item.year].filter(Boolean).join(" · ")
        }
      />
      <PosterText title={item.title} sub={item.genre} />
    </Link>
  );
  // Cards that open their own pages (search results) keep the plain poster.
  if (to) return card();
  return (
    <HoverPreview label={item.title} content={() => <MoviePreview item={item} />}>
      {card}
    </HoverPreview>
  );
}
