import { useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { tesoGenres, tesoRelayPoster, tesoYear, type TesoTitle } from "@/lib/teso-api";
import { PosterFrame, PosterText } from "@/components/youku/PosterCard";

/** Poster image: direct without referer first, then via the relay. */
export function TesoImg({ src, alt, className, eager }: { src: string; alt: string; className?: string; eager?: boolean }) {
  const [step, setStep] = useState(0);
  if (!src || step > 1) return <div className={`bg-muted ${className ?? ""}`} aria-label={alt} />;
  return (
    <img
      src={step === 0 ? src : tesoRelayPoster(src)}
      alt={alt}
      referrerPolicy="no-referrer"
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      onError={() => setStep((s) => s + 1)}
      className={className}
    />
  );
}

export function TesoCard({ item, block = false }: { item: TesoTitle; block?: boolean }) {
  const genres = tesoGenres(item);
  return (
    <Link
      to="/teso/t/$id"
      params={{ id: item.id }}
      aria-label={item.title.trim()}
      className={`group block ${block ? "w-full" : "w-[calc((100vw-3rem)/3)] shrink-0 sm:w-[168px]"}`}
    >
      <PosterFrame
        alt={item.title.trim()}
        image={<TesoImg src={item.poster_url} alt={item.title.trim()} className="size-full object-cover" />}
        {...(item.vj_name ? { corner: { label: item.vj_name } } : {})}
        info={[item.content_type === "series" ? "Series" : "Movie", tesoYear(item)].filter(Boolean).join(" · ")}
      />
      <PosterText title={item.title.trim()} sub={genres.slice(0, 2).join(" · ")} />
    </Link>
  );
}

/** Horizontal row with arrow buttons, matching the home page rails. */
export function TesoRow({ title, items }: { title: string; items: TesoTitle[] }) {
  const scroller = useRef<HTMLDivElement>(null);
  if (!items.length) return null;
  const scrollBy = (dir: 1 | -1) => {
    const el = scroller.current;
    if (el) el.scrollBy({ left: dir * Math.max(el.clientWidth * 0.8, 320), behavior: "smooth" });
  };
  const arrow = "absolute top-[38%] z-10 hidden size-10 -translate-y-1/2 place-items-center rounded-full bg-background/80 text-foreground ring-1 ring-border backdrop-blur-md transition hover:bg-brand hover:text-brand-foreground sm:grid";
  return (
    <section className="mt-8 lg:mt-10">
      <h2 className="section-title mb-3 sm:mb-4">{title}</h2>
      <div className="relative">
        <div ref={scroller} className="scrollbar-none flex gap-3 overflow-x-auto scroll-smooth pb-1 pr-2 sm:pr-4">
          {items.map((m) => <TesoCard key={m.id} item={m} />)}
        </div>
        <button type="button" aria-label="Scroll left" onClick={() => scrollBy(-1)} className={`${arrow} left-1`}><ChevronLeft className="size-5" /></button>
        <button type="button" aria-label="Scroll right" onClick={() => scrollBy(1)} className={`${arrow} right-1`}><ChevronRight className="size-5" /></button>
      </div>
    </section>
  );
}
