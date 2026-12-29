import { useState, type ReactNode } from "react";

/**
 * The Youku poster tile: 3:4 artwork with a blue corner ribbon (rating, rank),
 * a small tag top-right, one line of details over the bottom of the artwork,
 * and the title with a quieter second line underneath.
 */
export function PosterFrame({
  src,
  alt,
  image,
  ribbon,
  corner,
  tag,
  info,
  priority = false,
  eager = true,
  children,
}: {
  src?: string | null;
  alt: string;
  /** Custom artwork element (used when the image needs its own fallback). */
  image?: ReactNode;
  /** Blue corner ribbon: a small label over a bold value. */
  ribbon?: { label: string; value: string } | null;
  /** Custom top-left chip, e.g. the VJ name. Wins over the ribbon. */
  corner?: { label: string; className?: string } | null;
  tag?: { label: string; gold?: boolean } | null;
  info?: string | null;
  priority?: boolean;
  eager?: boolean;
  children?: ReactNode;
}) {
  // Artwork that fails to load shows the plain title tile instead of a broken image.
  const [brokenSrc, setBrokenSrc] = useState<string | null>(null);
  return (
    <div className="relative aspect-[3/4] overflow-hidden rounded-lg bg-card">
      {image ??
        (src && src !== brokenSrc ? (
          <img
            // Also catches artwork that failed before the page finished loading.
            ref={(img) => {
              if (img?.complete && img.naturalWidth === 0) setBrokenSrc(src);
            }}
            onError={() => setBrokenSrc(src)}
            src={src}
            alt={alt}
            loading={eager ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : "low"}
            decoding="async"
            width={168}
            height={224}
            className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="grid size-full place-items-center px-2 text-center text-sm text-muted-foreground">{alt}</div>
        ))}
      {corner ? (
        <span
          className={`absolute left-0 top-0 z-10 max-w-[70%] truncate rounded-br-lg px-2 py-1 text-[10px] font-bold uppercase leading-none text-foreground sm:text-[11px] ${corner.className ?? "bg-primary"}`}
        >
          {corner.label}
        </span>
      ) : ribbon ? (
        <>
          <span aria-hidden="true" className="poster-ribbon pointer-events-none absolute inset-0" />
          <span className="absolute left-2 top-1 z-10 text-xs font-medium leading-tight text-foreground sm:text-sm">
            {ribbon.label}
            <span className="block font-bold">{ribbon.value}</span>
          </span>
        </>
      ) : null}
      {tag && (
        <span
          className={`absolute right-1.5 top-1.5 z-10 rounded bg-background/60 px-1.5 py-px text-[11px] sm:text-xs ${tag.gold ? "text-vip" : "text-foreground"}`}
        >
          {tag.label}
        </span>
      )}
      {info && (
        <span className="pointer-events-none absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-background/90 to-transparent px-1.5 pb-1.5 pt-7 text-right text-[11px] text-foreground/85 sm:text-xs">
          {info}
        </span>
      )}
      {children}
    </div>
  );
}

export function PosterText({ title, sub }: { title: string; sub?: string | null | undefined }) {
  return (
    <>
      <p className="mt-2 truncate text-sm text-foreground/65 transition-colors group-hover:text-foreground sm:mt-3 sm:text-base">
        {title}
      </p>
      {sub && <p className="mt-0.5 truncate text-xs text-foreground/40 sm:text-sm">{sub}</p>}
    </>
  );
}
