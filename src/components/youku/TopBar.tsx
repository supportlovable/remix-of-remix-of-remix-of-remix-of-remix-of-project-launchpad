import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { WebHeader } from "@/components/youku/WebHeader";
import { searchTitles } from "@/lib/catalog.functions";
import type { CatalogItem } from "@/lib/moviebox";
import { watchSlug } from "@/lib/watch-links";
import { useNativeApp } from "@/hooks/useNativeApp";
import { AppTopBar } from "./AppShell";

export function TopBar({ play = false }: { play?: boolean } = {}) {
  const native = useNativeApp();
  return native ? <AppTopBar /> : <WebTopBar play={play} />;
}

function WebTopBar({ play }: { play: boolean }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<CatalogItem[]>([]);
  const [focused, setFocused] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const q = query.trim();
    if (q) {
      setSuggestions([]);
      navigate({ to: "/search", search: { q } });
    }
  };

  // Live recommendations while typing.
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setSuggestions([]);
      return;
    }
    const t = setTimeout(async () => {
      const items = await searchTitles({ data: { q } });
      setSuggestions(items.slice(0, 6));
    }, 300);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setFocused(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const searchForm = () => (
    <div ref={boxRef} className="relative">
      <form
        onSubmit={submit}
        role="search"
        className="flex h-9 items-center gap-2 rounded-full bg-foreground/[0.08] pl-4 pr-3 focus-within:ring-1 focus-within:ring-ring"
      >
        <input
          aria-label="Search movies and series"
          placeholder="Search movies and series"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => setFocused(true)}
          className="w-full min-w-0 bg-transparent text-sm text-foreground outline-none placeholder:text-foreground/50"
        />
        <button type="submit" aria-label="Search" className="shrink-0 text-foreground/70 hover:text-foreground">
          <Search className="size-4" />
        </button>
      </form>

      {focused && suggestions.length > 0 && (
        <div className="absolute inset-x-0 top-11 z-50 overflow-hidden rounded-2xl bg-card/95 p-1.5 shadow-2xl ring-1 ring-border backdrop-blur-xl">
          {suggestions.map((item) => (
            <Link
              key={item.id}
              to="/watch/$id"
              params={{ id: watchSlug(item) }}
              onClick={() => {
                setFocused(false);
                setSuggestions([]);
              }}
              className="flex items-center gap-3 rounded-xl px-2 py-1.5 transition hover:bg-foreground/10"
            >
              {item.poster ? (
                <img
                  src={item.poster}
                  alt=""
                  className="h-11 w-8 shrink-0 rounded-md object-cover"
                />
              ) : (
                <div className="h-11 w-8 shrink-0 rounded-md bg-muted" />
              )}
              <div className="min-w-0">
                <p className="truncate text-[13px] font-semibold text-foreground">{item.title}</p>
                <p className="truncate text-[11px] text-muted-foreground">
                  {[item.year, item.genre].filter(Boolean).join(" · ")}
                </p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <header className="youku-header pointer-events-auto fixed inset-x-0 top-0 z-50">
      {/* Phone: one row for brand, sections and account. */}
      <div className="flex w-full min-w-0 justify-center pb-1 lg:hidden">
        <AppTopBar floatNav />
      </div>
      <WebHeader play={play} search={searchForm()} />
    </header>
  );
}
