import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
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

const HERO_HEIGHT = "h-[200px] sm:h-[250px] xl:h-[300px]";
/** Same shape as the desktop app's home hero: one wide slide and a narrow "up next" slide. */
export const HERO_GRID = `grid ${HERO_HEIGHT} gap-2.5 sm:grid-cols-[2.3fr_1fr] sm:gap-3.5`;

const SLIDE_MS = 8000;

/** Where a card sits: -1 has left the screen, 0 is the wide slide, 1 is "up next", 2 waits off screen. */
const PLACE: Record<number, CSSProperties> = {
  [-1]: { left: "calc(-1 * (var(--hero-big) + var(--hero-gap)))", width: "var(--hero-big)" },
  0: { left: "0px", width: "var(--hero-big)" },
  1: { left: "calc(var(--hero-big) + var(--hero-gap))", width: "var(--hero-small)" },
  2: { left: "calc(var(--hero-big) + var(--hero-small) + 2 * var(--hero-gap))", width: "var(--hero-small)" },
};

export function HomeHero({ slides }: { slides: HeroCard[] }) {
  // `step` only ever grows, so the cards always travel the same way and never roll back.
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const n = slides.length;

  // Decided after mount: the server cannot read the visitor's motion setting.
  useEffect(() => {
    setPlaying(!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);

  useEffect(() => {
    if (!playing || n < 2) return;
    const id = setInterval(() => setStep((s) => s + 1), SLIDE_MS);
    return () => clearInterval(id);
  }, [playing, n]);

  if (!n) return null;
  const active = step % n;
  const places = n > 1 ? [-1, 0, 1, 2] : [0];

  return (
    <section aria-label="Featured titles" className={`hero-stage relative overflow-hidden rounded-2xl ${HERO_HEIGHT}`}>
      {places.map((place) => {
        const at = step + place;
        if (at < 0) return null;
        const card = slides[at % n];
        if (!card) return null;
        const big = place === 0;
        const shown = place === 0 || place === 1;
        return (
          <div
            key={at}
            aria-hidden={!shown}
            style={n > 1 ? PLACE[place] : { left: "0px", width: "100%" }}
            className={`absolute inset-y-0 overflow-hidden rounded-2xl bg-card motion-safe:transition-[left,width] motion-safe:duration-[900ms] motion-safe:ease-in-out ${place === 1 ? "max-sm:invisible" : ""}`}
          >
            <HeroLink card={card} className="absolute inset-0 block" tabIndex={shown ? 0 : -1}>
              {card.image ? (
                <img
                  src={card.image}
                  alt=""
                  loading="eager"
                  fetchPriority={at === 0 ? "high" : "auto"}
                  decoding="async"
                  className="absolute inset-0 size-full object-cover"
                />
              ) : (
                <span className="absolute inset-0 bg-muted" />
              )}
              <span className={`absolute bottom-3 left-3 flex flex-col items-start gap-1.5 sm:bottom-4 sm:left-4 ${big ? "right-24 sm:right-40" : "right-3"}`}>
                <small className="rounded-md bg-primary px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em] text-primary-foreground sm:text-[11px]">
                  {big ? (card.promo ? "Promo" : (card.vj && vjInfo(card.vj)?.name) || "Now trending") : "Up next"}
                </small>
                <span
                  role="heading"
                  aria-level={2}
                  className={`line-clamp-2 rounded-md bg-background px-2 py-1 font-bold leading-tight text-foreground ${big ? "text-base sm:text-2xl" : "text-sm sm:text-base"}`}
                >
                  {card.title}
                </span>
                {big && card.meta && (
                  <span className="max-w-full truncate rounded-md bg-background px-2 py-1 text-[11px] text-foreground sm:text-xs">{card.meta}</span>
                )}
              </span>
            </HeroLink>
          </div>
        );
      })}

      {n > 1 && (
        <>
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            className="absolute left-3 top-3 z-10 grid size-8 place-items-center rounded-full bg-background text-foreground transition-colors hover:bg-muted"
          >
            {playing ? <Pause className="size-3.5 fill-current" /> : <Play className="size-3.5 fill-current" />}
            <span className="sr-only">{playing ? "Pause slides" : "Play slides"}</span>
          </button>
          <div className="hero-dots absolute bottom-3 z-10 flex items-center rounded-full bg-background px-1.5 sm:bottom-4">
            {slides.map((s, j) => (
              <button
                key={s.id}
                type="button"
                aria-label={`Show slide ${j + 1}: ${s.title}`}
                aria-current={j === active ? "true" : undefined}
                onClick={() => {
                  // Always move forward to the chosen slide, never backwards.
                  setStep((cur) => cur + ((j - (cur % n) + n) % n));
                  setPlaying(false);
                }}
                className="grid h-6 place-items-center px-[3px]"
              >
                <i className={`block h-[7px] rounded-full transition-all duration-300 ${j === active ? "w-[22px] bg-brand" : "w-[7px] bg-foreground/35"}`} />
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

function HeroLink({ card, children, className, tabIndex }: { card: HeroCard; children: ReactNode; className: string; tabIndex: number }) {
  if (card.watchId)
    return (
      <Link to="/watch/$id" params={{ id: card.watchId }} className={className} tabIndex={tabIndex} aria-label={card.title}>
        {children}
      </Link>
    );
  const external = /^https?:\/\//.test(card.href);
  return (
    <a href={card.href} className={className} tabIndex={tabIndex} aria-label={card.title} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
      {children}
    </a>
  );
}
