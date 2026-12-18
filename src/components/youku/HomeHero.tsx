import { useEffect, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Pause, Play } from "lucide-react";
import { vjInfo } from "@/lib/vj";

export type HeroCard = {
  id: string;
  title: string;
  image: string | null;
  watchId?: string | undefined;
  href: string;
  vj?: string | null | undefined;
  promo: boolean;
  meta: string;
};

/** Same shape as the desktop app's home hero: one wide slide and a narrow "up next" slide. */
export const HERO_GRID = "grid h-[200px] gap-2.5 sm:h-[250px] sm:grid-cols-[2.3fr_1fr] sm:gap-3.5 xl:h-[300px]";

const SLIDE_MS = 8000;

export function HomeHero({ slides }: { slides: HeroCard[] }) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const n = slides.length;

  // Decided after mount: the server cannot read the visitor's motion setting.
  useEffect(() => {
    setPlaying(!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);

  useEffect(() => {
    if (!playing || n < 2) return;
    const id = setInterval(() => setIndex((i) => (i + 1) % n), SLIDE_MS);
    return () => clearInterval(id);
  }, [playing, n]);

  const current = slides[index % Math.max(n, 1)];
  const next = slides[(index + 1) % Math.max(n, 1)];
  if (!current) return null;

  return (
    <section aria-label="Featured titles" className={HERO_GRID}>
      <div className="group relative overflow-hidden rounded-2xl bg-card">
        <HeroLink card={current} className="absolute inset-0 block">
          <Backdrop key={current.id} card={current} priority={index === 0} />
          <span className="absolute inset-0 bg-(image:--gradient-hero-fade)" />
          <span key={`cap-${current.id}`} className="absolute inset-x-4 bottom-4 block animate-in fade-in duration-700 sm:inset-x-6 sm:bottom-[22px]">
            <small className="text-brand-gradient block text-[11px] font-bold uppercase tracking-[0.14em]">
              {current.promo ? "Promo" : current.vj ? (vjInfo(current.vj)?.name ?? "Now trending") : "Now trending"}
            </small>
            <span role="heading" aria-level={2} className="mt-1 mb-1.5 line-clamp-2 block max-w-[80%] text-xl font-bold leading-[1.1] text-foreground sm:max-w-[70%] sm:text-[28px]">
              {current.title}
            </span>
            {current.meta && <span className="block max-w-[70%] truncate text-xs text-foreground/80 sm:max-w-[60%] sm:text-sm">{current.meta}</span>}
          </span>
        </HeroLink>

        {n > 1 && (
          <>
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              className="absolute right-3 top-3 z-10 grid size-8 place-items-center rounded-full bg-background/60 text-foreground backdrop-blur-sm transition-colors hover:bg-background/80"
            >
              {playing ? <Pause className="size-3.5 fill-current" /> : <Play className="size-3.5 fill-current" />}
              <span className="sr-only">{playing ? "Pause slides" : "Play slides"}</span>
            </button>
            <div className="absolute bottom-3 right-3 z-10 flex items-center sm:bottom-4 sm:right-4">
              {slides.map((s, j) => (
                <button
                  key={s.id}
                  type="button"
                  aria-label={`Show slide ${j + 1}: ${s.title}`}
                  aria-current={j === index ? "true" : undefined}
                  onClick={() => {
                    setIndex(j);
                    setPlaying(false);
                  }}
                  className="grid h-6 place-items-center px-[3px]"
                >
                  <i className={`block h-[7px] rounded-full transition-all duration-300 ${j === index ? "w-[22px] bg-brand" : "w-[7px] bg-foreground/35"}`} />
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      {next && n > 1 && (
        <div className="relative hidden overflow-hidden rounded-2xl bg-card sm:block">
          <HeroLink card={next} className="absolute inset-0 block">
            <Backdrop key={next.id} card={next} priority={false} />
            <span className="absolute inset-0 bg-(image:--gradient-hero-bottom)" />
            <span key={`cap-${next.id}`} className="absolute inset-x-4 bottom-4 block animate-in fade-in duration-700 lg:inset-x-6 lg:bottom-[22px]">
              <small className="text-brand-gradient block text-[11px] font-bold uppercase tracking-[0.14em]">Up next</small>
              <span role="heading" aria-level={2} className="mt-1 line-clamp-2 block text-[17px] font-bold leading-[1.1] text-foreground">
                {next.title}
              </span>
            </span>
          </HeroLink>
        </div>
      )}
    </section>
  );
}

function Backdrop({ card, priority }: { card: HeroCard; priority: boolean }) {
  if (!card.image) return <span className="absolute inset-0 bg-muted" />;
  return (
    <img
      src={card.image}
      alt=""
      loading="eager"
      fetchPriority={priority ? "high" : "auto"}
      decoding="async"
      className="hero-zoom absolute inset-0 size-full animate-in fade-in object-cover duration-1000"
    />
  );
}

function HeroLink({ card, children, className }: { card: HeroCard; children: ReactNode; className: string }) {
  if (card.watchId)
    return (
      <Link to="/watch/$id" params={{ id: card.watchId }} className={className} aria-label={card.title}>
        {children}
      </Link>
    );
  const external = /^https?:\/\//.test(card.href);
  return (
    <a href={card.href} className={className} aria-label={card.title} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
      {children}
    </a>
  );
}
