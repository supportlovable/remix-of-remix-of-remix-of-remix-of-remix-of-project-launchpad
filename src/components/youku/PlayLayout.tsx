import { useState, type ReactNode } from "react";
import { BarChart3, Crown } from "lucide-react";
import { TopBar } from "./TopBar";
import { MobileNav } from "./MobileNav";
import { useSubscription } from "@/hooks/useSubscription";

/**
 * Youku's play page: no side menu, the player on the left with suggestions under
 * it, and a panel on the right with the details and episodes. On phones the
 * three stack and the player stays on screen while scrolling.
 */
export function PlayLayout({
  player,
  panel,
  below,
  theater = false,
}: {
  player: ReactNode;
  panel: ReactNode;
  below?: ReactNode;
  theater?: boolean;
}) {
  return (
    <div className="min-h-screen bg-background">
      <div className="relative h-[56px] lg:h-[76px]">
        <TopBar play />
      </div>
      <main className="px-3 pb-28 sm:px-4 lg:px-12 lg:pb-16">
        <div
          className={`flex flex-col gap-4 lg:grid lg:gap-x-6 ${
            theater ? "lg:grid-cols-1" : "lg:grid-cols-[minmax(0,1fr)_358px] lg:grid-rows-[auto_1fr]"
          }`}
        >
          <div className="sticky top-0 z-[60] -mx-3 min-w-0 sm:-mx-4 lg:static lg:z-auto lg:mx-0">{player}</div>
          <aside className={`min-w-0 ${theater ? "" : "lg:col-start-2 lg:row-span-2 lg:row-start-1"}`}>{panel}</aside>
          {below && <div className="min-w-0">{below}</div>}
        </div>
      </main>
      <MobileNav />
    </div>
  );
}

/** The 16:9 area shown when there is nothing to play. */
export function PlayNotice({ children }: { children: ReactNode }) {
  return (
    <div className="grid aspect-video w-full place-items-center bg-card px-6 text-center text-sm text-muted-foreground">
      {children}
    </div>
  );
}

export function PlayDetails({
  title,
  highlight,
  meta,
  description,
}: {
  title: string;
  /** The first, brighter fact, e.g. the review score or VJ. */
  highlight?: ReactNode;
  meta: (string | number | null | undefined)[];
  description?: string | null | undefined;
}) {
  return (
    <div>
      <h1 className="text-xl font-medium text-foreground lg:text-2xl">{title}</h1>
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-foreground/45">
        {highlight}
        {meta.filter(Boolean).map((bit, i) => (
          <span key={`${i}-${bit}`}>{bit}</span>
        ))}
      </div>
      {description && <p className="mt-3 line-clamp-2 text-sm leading-6 text-foreground/60">{description}</p>}
    </div>
  );
}

/** The gold membership card, shown while the viewer cannot play yet. */
export function MemberCard() {
  const { canPlay, openSubscribe } = useSubscription();
  if (canPlay) return null;
  return (
    <div className="vip-card mt-5 rounded-lg p-4">
      <p className="flex items-center gap-2 text-base font-medium text-vip">
        <Crown className="size-4" /> Become a member
      </p>
      <p className="mt-1 text-sm text-vip/70">Watch and download every title in full quality.</p>
      <button
        type="button"
        onClick={openSubscribe}
        className="vip-button mt-3 h-9 w-full rounded text-sm font-semibold text-vip-foreground hover:brightness-105"
      >
        Subscribe now
      </button>
    </div>
  );
}

type Season = { key: string; label: string; active: boolean; onPick: () => void };
type Episode = {
  key: string;
  number: number;
  active: boolean;
  disabled?: boolean;
  title?: string;
  onPick: () => void;
};

const FIRST_EPISODES = 18;

/** Youku's numbered episode squares, six to a row. */
export function EpisodePanel({ seasons, episodes }: { seasons: Season[]; episodes: Episode[] }) {
  const [all, setAll] = useState(false);
  // Never hide the episode that is playing.
  const expanded = all || episodes.findIndex((e) => e.active) >= FIRST_EPISODES;
  const shown = expanded ? episodes : episodes.slice(0, FIRST_EPISODES);
  return (
    <section className="mt-7">
      <div className="flex items-end justify-between gap-3">
        <h2 className="section-title">Episodes</h2>
        <span className="text-xs text-foreground/40">{episodes.length} episodes</span>
      </div>
      {seasons.length > 1 && (
        <div className="scrollbar-none mt-3 flex gap-5 overflow-x-auto">
          {seasons.map((s) => (
            <button
              key={s.key}
              type="button"
              onClick={s.onPick}
              aria-pressed={s.active}
              className={`shrink-0 text-sm ${s.active ? "font-medium text-primary" : "text-foreground/60 hover:text-foreground"}`}
            >
              {s.label}
            </button>
          ))}
        </div>
      )}
      <div className="mt-3 grid grid-cols-6 gap-2">
        {shown.map((e) => (
          <button
            key={e.key}
            type="button"
            title={e.title ?? `Episode ${e.number}`}
            aria-label={`Episode ${e.number}`}
            aria-current={e.active}
            disabled={e.disabled}
            onClick={e.onPick}
            className={`grid aspect-square place-items-center rounded text-lg transition-colors disabled:cursor-not-allowed disabled:opacity-35 lg:text-xl ${
              e.active
                ? "bg-foreground/[0.14] text-primary ring-1 ring-foreground/20"
                : "bg-foreground/[0.05] text-foreground/60 hover:bg-foreground/10 hover:text-foreground"
            }`}
          >
            {e.active ? <BarChart3 className="size-5" aria-hidden="true" /> : e.number}
          </button>
        ))}
      </div>
      {!expanded && episodes.length > FIRST_EPISODES && (
        <button
          type="button"
          onClick={() => setAll(true)}
          className="mt-3 h-9 w-full rounded bg-foreground/[0.05] text-sm text-foreground/60 hover:text-foreground"
        >
          View all
        </button>
      )}
    </section>
  );
}

/** Wide thumbnails beside the player. */
export function SideList<T>({
  title,
  items,
  render,
}: {
  title: string;
  items: T[];
  render: (item: T) => ReactNode;
}) {
  if (!items.length) return null;
  return (
    <section className="mt-7 hidden lg:block">
      <h2 className="section-title mb-3">{title}</h2>
      <div className="space-y-3">{items.map(render)}</div>
    </section>
  );
}

export function SideRow({ image, title, meta }: { image?: string | null | undefined; title: string; meta?: string }) {
  return (
    <span className="group flex gap-3">
      <span className="h-[99px] w-44 shrink-0 overflow-hidden rounded-lg bg-card">
        {image && <img src={image} alt="" width={176} height={99} loading="lazy" decoding="async" className="size-full object-cover" />}
      </span>
      <span className="flex min-w-0 flex-col justify-between py-0.5">
        <span className="line-clamp-2 text-sm text-foreground/85 group-hover:text-primary">{title}</span>
        {meta && <span className="truncate text-xs text-foreground/40">{meta}</span>}
      </span>
    </span>
  );
}
