import { useState, type ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, Code2, Download, Gem, ListFilter, LogOut, Shield, Tv, User as UserIcon } from "lucide-react";
import logoSrc from "@/assets/moviemax-logo.png";
import { AuthModal } from "@/components/auth/AuthModal";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useIsAdmin } from "@/hooks/useAuth";
import { useSubscription } from "@/hooks/useSubscription";
import { db as supabase } from "@/lib/db";
import { fdb } from "@/lib/fdb";
import { InstallAppButton } from "./InstallAppButton";
import { BROWSE_START } from "@/lib/browse-start";

const tool = "flex shrink-0 flex-col items-center gap-1 text-[10px] leading-none text-foreground/60 transition-colors hover:text-foreground";
const pill = "flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-foreground/[0.08] px-4 text-sm transition-colors hover:bg-foreground/[0.14]";

const TABS = [
  { to: "/", label: "Home" },
  { to: "/browse", label: "English" },
  { to: "/luo", label: "Luo" },
  { to: "/luganda", label: "Luganda" },
  { to: "/teso", label: "Teso" },
] as const;

/** Youku's play pages have no side menu; the main sections sit beside the logo. */
function PlayTabs() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const active = (to: string) => (to === "/" ? pathname.startsWith("/watch") : pathname.startsWith(to));
  return (
    <nav aria-label="Sections" className="flex shrink-0 items-center gap-6 pl-3 text-lg">
      {TABS.map((tab, i) => (
        <Link
          key={tab.to}
          to={tab.to}
          {...(tab.to === "/browse" ? { search: BROWSE_START } : {})}
          className={`${i > 0 ? "hidden xl:block" : ""} transition-colors ${active(tab.to) ? "text-foreground" : "text-foreground/60 hover:text-foreground"}`}
        >
          {tab.label}
        </Link>
      ))}
      <DropdownMenu>
        <DropdownMenuTrigger className="flex items-center gap-1 text-foreground/60 outline-none hover:text-foreground focus-visible:text-foreground">
          Categories <ChevronDown className="size-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="z-[80] w-44">
          {TABS.slice(1).map((tab) => (
            <DropdownMenuItem key={tab.to} asChild className="xl:hidden">
              <Link to={tab.to} {...(tab.to === "/browse" ? { search: BROWSE_START } : {})}>{tab.label}</Link>
            </DropdownMenuItem>
          ))}
          <DropdownMenuItem asChild><Link to="/category/$slug" params={{ slug: "movies" }}>Movies</Link></DropdownMenuItem>
          <DropdownMenuItem asChild><Link to="/category/$slug" params={{ slug: "drama" }}>Series</Link></DropdownMenuItem>
          <DropdownMenuItem asChild><Link to="/category/$slug" params={{ slug: "animation" }}>Animation</Link></DropdownMenuItem>
          <DropdownMenuItem asChild><Link to="/music">Music</Link></DropdownMenuItem>
          <DropdownMenuItem asChild><Link to="/channels">Channels</Link></DropdownMenuItem>
          <DropdownMenuItem asChild><Link to="/plans">Membership</Link></DropdownMenuItem>
          <DropdownMenuItem asChild><Link to="/tutorial">Tutorial</Link></DropdownMenuItem>
          <DropdownMenuItem asChild className="2xl:hidden"><Link to="/developer">Developer API</Link></DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </nav>
  );
}

function Account() {
  const { isAdmin, user } = useIsAdmin();
  const [authOpen, setAuthOpen] = useState(false);
  const staff = useQuery({
    queryKey: ["my-staff-role", user?.id],
    enabled: !!user && !isAdmin,
    queryFn: async () => {
      if (!user) return false;
      const { data } = await fdb.from("user_roles").select("*").eq("user_id", user.id).maybeSingle();
      return data?.role === "staff";
    },
  });

  const avatar = (
    <span className="grid size-5 place-items-center rounded-full bg-foreground/70 text-background">
      <UserIcon className="size-3.5" />
    </span>
  );

  return (
    <>
      {user ? (
        <DropdownMenu>
          <DropdownMenuTrigger aria-label="Account" className={`${pill} outline-none focus-visible:ring-2 focus-visible:ring-ring`}>
            {avatar}
            <span className="text-foreground/85">Me</span>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="z-[80] w-52">
            <DropdownMenuLabel className="truncate text-xs font-normal text-muted-foreground">{user.email}</DropdownMenuLabel>
            <DropdownMenuItem asChild>
              <Link to="/profile"><UserIcon className="size-4" /> My profile</Link>
            </DropdownMenuItem>
            {(isAdmin || !!staff.data) && (
              <DropdownMenuItem asChild>
                <Link to="/admin"><Shield className="size-4" /> Admin panel</Link>
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onSelect={() => void supabase.auth.signOut()}>
              <LogOut className="size-4" /> Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        <button type="button" onClick={() => setAuthOpen(true)} aria-label="Login" className={pill}>
          {avatar}
          <span className="text-foreground/85">Login</span>
        </button>
      )}
      <AuthModal open={authOpen} onOpenChange={setAuthOpen} />
    </>
  );
}

/** The computer header: logo, search, membership pill, icon shortcuts and sign-in. */
export function WebHeader({ play = false, search }: { play?: boolean; search: ReactNode }) {
  const { openSubscribe } = useSubscription();
  return (
    <div className="hidden h-[76px] w-full items-center gap-5 pr-6 lg:flex xl:pr-12">
      <Link to="/" aria-label="MOVIE MAX home" className="flex w-[var(--sidebar-w)] shrink-0 items-center gap-1.5 pl-5">
        <img src={logoSrc} alt="" className="size-8 shrink-0 object-contain" />
        <span className="brand-logo-text whitespace-nowrap text-sm font-extrabold leading-none">MOVIE MAX</span>
      </Link>
      {play && <PlayTabs />}
      <div className="flex min-w-0 flex-1 justify-end">
        <div className="w-full min-w-0 max-w-[315px]">{search}</div>
      </div>
      <button type="button" onClick={openSubscribe} className={`${pill} text-vip`}>
        <Gem className="size-4" /> Subscribe
      </button>
      <Link to="/browse" search={BROWSE_START} className={`${tool} ${play ? "max-2xl:hidden" : ""}`}>
        <ListFilter className="size-5" /> Filter
      </Link>
      <Link to="/downloads" className={tool}>
        <Download className="size-5" /> Downloads
      </Link>
      <a href="https://livetv.movie-max.site/" target="_blank" rel="noopener" className={tool}>
        <Tv className="size-5" /> Live TV
      </a>
      <InstallAppButton tool />
      <Link to="/developer" aria-label="Developer dashboard" className={`${tool} ${play ? "max-2xl:hidden" : ""}`}>
        <Code2 className="size-5" /> API
      </Link>
      <Account />
    </div>
  );
}
