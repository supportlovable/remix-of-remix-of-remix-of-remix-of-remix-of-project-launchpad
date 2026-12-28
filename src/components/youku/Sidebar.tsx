import { Link, useRouterState } from "@tanstack/react-router";
import {
  Cat,
  CircleHelp,
  Clapperboard,
  Download,
  Film,
  Flame,
  Gem,
  Globe,
  House,
  Mic,
  Music2,
  RadioTower,
  Sparkles,
  Tv,
  type LucideIcon,
} from "lucide-react";
import { MOVIEMAX_TV_URL } from "./MovieMaxTvPrompt";
import { BROWSE_START } from "@/lib/browse-start";

type PageTo = "/" | "/browse" | "/luo" | "/luganda" | "/teso" | "/music" | "/channels" | "/plans" | "/downloads" | "/tutorial";
type Item = { label: string; icon: LucideIcon } & (
  | { to: PageTo; slug?: never; href?: never }
  | { slug: string; to?: never; href?: never }
  | { href: string; to?: never; slug?: never }
);

const ITEMS: Item[] = [
  { label: "Home", icon: House, to: "/" },
  { label: "English", icon: Globe, to: "/browse" },
  { label: "Luo", icon: Flame, to: "/luo" },
  { label: "Luganda", icon: Mic, to: "/luganda" },
  { label: "Teso", icon: Sparkles, to: "/teso" },
  { label: "Movies", icon: Film, slug: "movies" },
  { label: "Series", icon: Clapperboard, slug: "drama" },
  { label: "Animation", icon: Cat, slug: "animation" },
  { label: "Music", icon: Music2, to: "/music" },
  { label: "Live TV", icon: Tv, href: MOVIEMAX_TV_URL },
  { label: "Channels", icon: RadioTower, to: "/channels" },
  { label: "Membership", icon: Gem, to: "/plans" },
  { label: "Downloads", icon: Download, to: "/downloads" },
  { label: "Tutorial", icon: CircleHelp, to: "/tutorial" },
];

/** Youku's left menu: icon and name, bright and larger for the current page. */
export function Sidebar() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  const itemClass = (active: boolean) =>
    `flex h-12 w-full shrink-0 items-center gap-1.5 pl-[34px] pr-2 transition-colors ${
      active ? "text-lg font-medium text-foreground" : "text-base text-foreground/60 hover:text-foreground"
    }`;

  return (
    <aside className="fixed bottom-0 left-0 top-0 z-30 hidden w-[var(--sidebar-w)] flex-col bg-sidebar pt-[76px] lg:flex">
      <nav aria-label="Categories" className="scrollbar-none flex-1 overflow-y-auto pb-6">
        {ITEMS.map((item) => {
          const active = item.slug
            ? pathname === `/category/${item.slug}`
            : item.to === "/"
              ? pathname === "/"
              : !!item.to && (pathname === item.to || pathname.startsWith(`${item.to}/`));
          const inner = (
            <>
              <item.icon aria-hidden="true" className="size-4 shrink-0" strokeWidth={active ? 2.6 : 1.8} />
              <span className="truncate">{item.label}</span>
            </>
          );
          const current = active ? ({ "aria-current": "page" } as const) : {};
          if (item.href)
            // Opens the live TV site in this same tab.
            return (
              <a key={item.label} href={item.href} className={itemClass(false)}>
                {inner}
              </a>
            );
          if (item.slug)
            return (
              <Link key={item.label} to="/category/$slug" params={{ slug: item.slug }} className={itemClass(active)} {...current}>
                {inner}
              </Link>
            );
          return (
            <Link
              key={item.label}
              to={item.to ?? "/"}
              {...(item.to === "/browse" ? { search: BROWSE_START } : {})}
              className={itemClass(active)}
              {...current}
              {...(item.to === "/luo" ? { "data-tour": "luo-tab" } : {})}
            >
              {inner}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
