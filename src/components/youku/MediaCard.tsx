import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Star } from "lucide-react";
import type { CatalogItem } from "@/lib/moviebox";
import { watchSlug } from "@/lib/watch-links";
import { MoviePreview } from "./MoviePreview";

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
  tag?: { label: string; className?: string };
}) {
  const anchor = useRef<HTMLAnchorElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [preview, setPreview] = useState<{ left: number; top: number } | null>(null);
  const cancel = () => { if (timer.current) clearTimeout(timer.current); };
  const close = () => { cancel(); timer.current = setTimeout(() => setPreview(null), 150); };
  const open = () => {
    if (to || !window.matchMedia("(hover: hover) and (min-width: 768px)").matches) return;
    cancel();
    timer.current = setTimeout(() => {
      const rect = anchor.current?.getBoundingClientRect();
      if (!rect) return;
      setPreview({ left: Math.max(12, Math.min(window.innerWidth - 332, rect.left + rect.width / 2 - 160)), top: Math.max(76, Math.min(window.innerHeight - 420, rect.top - 12)) });
    }, 250);
  };
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  useEffect(() => {
    if (!preview) return;
    const dismiss = () => setPreview(null);
    const key = (event: KeyboardEvent) => { if (event.key === "Escape") dismiss(); };
    window.addEventListener("scroll", dismiss, true);
    window.addEventListener("resize", dismiss);
    window.addEventListener("keydown", key);
    return () => { window.removeEventListener("scroll", dismiss, true); window.removeEventListener("resize", dismiss); window.removeEventListener("keydown", key); };
  }, [preview]);
  return (
    <>
    <Link
      ref={anchor}
      onMouseEnter={open}
      onMouseLeave={close}
      onFocus={open}
      onBlur={close}
      to={(to ?? "/watch/$id") as "/watch/$id"}
      params={{ id: to ? item.id : watchSlug(item) }}
      aria-label={item.title}
      className={`group block ${block ? "w-full" : "w-[calc((100vw-3rem)/3)] shrink-0 sm:w-[168px]"}`}
    >
      <div className="relative aspect-[2/3] overflow-hidden rounded-md bg-muted ring-1 ring-border transition-transform duration-200 group-hover:-translate-y-1 group-hover:ring-brand">
        {item.poster ? (
          <img
            src={item.poster}
            alt={item.title}
            // Every poster is fetched right away (not only the visible row), so
            // scrolling never lands on a blank tile. Off-screen artwork is
            // simply queued at a lower priority than the first row.
            loading={priority ? "eager" : "lazy"}
            width={168}
            height={252}
            fetchPriority={priority ? "high" : "low"}
            decoding="async"
            className="size-full object-cover"
          />
        ) : (
          <div className="grid size-full place-items-center px-2 text-center text-sm text-muted-foreground">
            {item.title}
          </div>
        )}
        {tag && (
          <span
            className={`absolute left-1 top-1 z-10 rounded px-1.5 py-0.5 text-[10px] font-black uppercase tracking-wide text-primary-foreground shadow ${
              tag.className ?? "bg-brand"
            }`}
          >
            {tag.label}
          </span>
        )}
        {typeof rank === "number" && (
          <span className="absolute left-0 top-0 rounded-br-lg bg-brand px-2 py-0.5 text-[11px] font-black text-brand-foreground">
            {rank}
          </span>
        )}
        {item.appointmentDate ? (
          <span className="absolute left-0 top-0 grid w-9 place-items-center rounded-br-lg bg-channel px-1 py-1 text-[11px] font-bold leading-tight text-channel-foreground">
            <span>{new Date(item.appointmentDate).toLocaleString("en-US", { month: "short" })}</span>
            <span className="text-[13px]">{new Date(item.appointmentDate).getUTCDate()}</span>
          </span>
        ) : (
          <span
            className={`absolute right-1 top-1 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase leading-tight ${
              item.type === "series" ? "badge-hot" : "badge-vip"
            }`}
          >
            {item.type === "series" ? "Series" : "Movie"}
          </span>
        )}
        {item.appointmentDate && item.booked ? (
          <span className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 bg-background/70 py-0.5 text-[10px] font-semibold text-foreground backdrop-blur-md">
            {item.booked.toLocaleString()} booked
          </span>
        ) : null}
        {item.rating && !item.appointmentDate && (
          <span className="absolute bottom-1 right-1 flex items-center gap-1 rounded bg-background/80 px-1.5 py-0.5 text-[11px] font-semibold text-foreground backdrop-blur-md">
            <Star className="size-3 fill-current" />
            {item.rating}
          </span>
        )}

      </div>
      <p className="mt-2 truncate text-[13px] text-muted-foreground transition-colors group-hover:text-foreground">
        {item.title}
      </p>
      {(item.year || item.genre) && (
        <p className="truncate text-[11px] text-muted-foreground/70">
          {[item.year, item.genre].filter(Boolean).join(" · ")}
        </p>
      )}
    </Link>
    {preview && createPortal(<div role="region" aria-label={`Preview ${item.title}`} onMouseEnter={cancel} onMouseLeave={close} onFocus={cancel} onBlur={close} className="movie-hover-preview fixed z-[60] w-80 overflow-hidden rounded-lg bg-card shadow-2xl ring-1 ring-border" style={preview}><MoviePreview item={item} /></div>, document.body)}
    </>
  );
}
