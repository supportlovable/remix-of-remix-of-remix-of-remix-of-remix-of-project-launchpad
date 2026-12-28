import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useQuery } from "@tanstack/react-query";
import { Sidebar } from "@/components/youku/Sidebar";
import { TopBar } from "@/components/youku/TopBar";
import { MobileNav } from "@/components/youku/MobileNav";
import { AppDownloadBanner } from "@/components/youku/AppDownloadBanner";
import { Rail } from "@/components/youku/Rail";
import { RowSkeleton } from "@/components/youku/Skeletons";
import { VjRail } from "@/components/youku/VjRail";
import { InAppPromos } from "@/components/youku/InAppPromos";
import { isAdultItem } from "@/lib/categories";
import { LatestUploads } from "@/components/luo/LatestUploads";
import { getHome } from "@/lib/catalog.functions";
import type { CatalogItem } from "@/lib/moviebox";
import { heroHref, loadHeroSlides } from "@/lib/hero";
import { watchSlug } from "@/lib/watch-links";
import { MovieBoxFeed } from "@/components/youku/MovieBoxFeed";
import { SiteFooter } from "@/components/youku/SiteFooter";
import { HERO_GRID, HomeHero, type HeroCard } from "@/components/youku/HomeHero";

const homeQuery = queryOptions({
  queryKey: ["home"],
  // Some hosts (e.g. Cloudflare) get refused by the catalog server-side, but the
  // web catalog accepts visitors' browsers directly — so fall back to that.
  queryFn: async () => {
    // In the browser, load the MovieBox web home directly first: hosted servers
    // (e.g. Cloudflare) are often refused or served a trimmed home with only one row.
    if (typeof window !== "undefined") {
      try {
        const { fetchHome } = await import("@/lib/moviebox");
        const home = (await fetchHome()) as import("@/lib/catalog.functions").HomeData;
        if (home.rows.length) return home;
      } catch {
        /* fall through to the server */
      }
    }
    return getHome();
  },
  // Keep the front page live: the catalog's trending / coming-soon rails move
  // every few minutes, so refresh in the background rather than caching for long.
  staleTime: 30 * 1000,
  refetchInterval: 2 * 60 * 1000,
  refetchIntervalInBackground: true,
  refetchOnWindowFocus: true,
  refetchOnMount: "always",
  retry: 3,
  retryDelay: (attempt) => Math.min(2000 * 2 ** attempt, 15000),
});





export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      {
        title: "MOVIE MAX — Watch and Download Translated movies English, Hindi, Luganda, Luo, Teso, esla, ptbr, Tamil, Telugu and in their original language with subtitles.",
      },
      {
        name: "description", content: "Watch and Download Translated movies English, Hindi, Luganda, Luo, Teso, esla, ptbr, Tamil, Telugu and in their original language with subtitles.",
      },
      {
        property: "og:title", content: "MOVIE MAX — Watch and Download Translated movies English, Hindi, Luganda, Luo, Teso, esla, ptbr, Tamil, Telugu and in their original language with subtitles.",
      },
      {
        property: "og:description", content: "Watch and Download Translated movies English, Hindi, Luganda, Luo, Teso, esla, ptbr, Tamil, Telugu and in their original language with subtitles.",
      },
      { property: "og:url", content: "/" },
      { property: "og:type", content: "website" },
      { property: "og:image", content: "https://movie-max.site/brand/share.jpg" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: "https://movie-max.site/brand/share.jpg" },
    ],
  }),
  // No blocking loader: the shell + skeletons render instantly and the catalog
  // fills in from the browser — this keeps first paint fast on every host.
  component: HomePage,
});

function HomePage() {
  const { data, refetch } = useQuery(homeQuery);
  // On some hosts the upstream hero list comes back empty; fall back to
  // trending / first rail titles that have artwork so the slider never vanishes.
  const autoHero = (() => {
    const h = data?.hero ?? [];
    if (h.length) return h;
    const pool = [
      ...(data?.trending ?? []),
      ...((data?.rows ?? []).flatMap((r) => r.items ?? [])),
    ];
    const seen = new Set<string>();
    return pool
      .filter((i) => (i.backdrop || i.poster) && !seen.has(i.id) && seen.add(i.id))
      .slice(0, 10)
      .map((i) => ({ ...i, backdrop: i.backdrop ?? i.poster }));
  })();
  // Admin-curated hero (API picks, uploaded VJ titles, promo banners) wins
  // over the automatic hero whenever the admin has saved any slides.
  const curated = useQuery({ queryKey: ["hero_slides"], queryFn: loadHeroSlides, staleTime: 60_000 });
  const slides: HeroCard[] = curated.data?.length
    ? curated.data.map((h) => ({
        id: h.key,
        title: h.title,
        image: h.image,
        watchId: h.kind === "api" ? h.refId : undefined,
        href: heroHref(h),
        vj: h.kind === "upload" ? h.vj : null,
        promo: h.kind === "promo",
        meta: h.subtitle ?? "",
      }))
    : autoHero.map((s) => ({
        id: s.id,
        title: s.title,
        image: s.backdrop,
        watchId: watchSlug(s),
        href: `/watch/${watchSlug(s)}`,
        vj: null,
        promo: false,
        meta: [s.year, s.genre, s.rating ? `IMDb ${s.rating}` : null].filter(Boolean).join(" · "),
      }));
  // Keep the skeleton up until the first visible slide images have actually
  // downloaded, so cards never pop in half-loaded under or beside it.
  const [heroReady, setHeroReady] = useState(false);
  const slideKey = slides.map((s) => s.id).join("|");
  useEffect(() => {
    setHeroReady(false);
    if (!slides.length) return;
    let cancelled = false;
    const first = slides.slice(0, 2).map((s) => s.image).filter(Boolean) as string[];
    const done = () => {
      if (!cancelled) setHeroReady(true);
    };
    if (!first.length) {
      done();
      return;
    }
    let left = first.length;
    const one = () => {
      if (--left <= 0) done();
    };
    for (const src of first) {
      const img = new Image();
      img.onload = one;
      img.onerror = one;
      img.src = src;
    }
    // Never trap the page on a slow network — reveal after 5s regardless.
    const t = setTimeout(done, 5000);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slideKey]);

  // If a response came back empty (upstream unreachable), retry so the page
  // still fills in.
  const degraded = !!data && (data.degraded === true || data.rows.length === 0);
  useEffect(() => {
    if (!degraded) return;
    const t = setTimeout(() => void refetch(), 15_000);
    return () => clearTimeout(t);
  }, [degraded, refetch]);
  // Row titles arrive with emoji from upstream; strip them for a clean typographic look.
  const cleanTitle = (t: string) =>
    t.replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{2B00}-\u{2BFF}]/gu, "").trim();
  const clean = <T extends { title: string; genre?: string | null }>(items: T[]) =>
    items.filter((i) => !isAdultItem(i));
  // Only the MovieBox website's own home sections are shown.
  const sections: { title: string; items: CatalogItem[]; ranked?: boolean }[] = (data?.rows ?? []).map((r) => ({ title: cleanTitle(r.title), items: clean(r.items) }))
    .filter((s) => s.items.length > 0);

  const comingSoon = clean(data?.comingSoon ?? []);
  const rails = sections;


  return (
    <div className="min-h-screen bg-background">
      <Sidebar />
      <div className="lg:pl-[var(--sidebar-w)]">
        <div className="relative">
          <TopBar />

          <div className="px-3 pt-[68px] sm:px-4 lg:px-12 lg:pt-20">
            {heroReady && slides.length ? (
              <HomeHero slides={slides} />
            ) : (
              <div className={HERO_GRID}>
                <div className="animate-pulse rounded-2xl bg-muted/40" />
                <div className="hidden animate-pulse rounded-2xl bg-muted/40 sm:block" />
              </div>
            )}
          </div>

          <div className="relative z-20 mt-4 mb-3 pl-3 sm:pl-4 lg:pl-12">
            <VjRail />
          </div>

          <div className="relative z-10 pl-3 sm:pl-4 lg:pl-12">
            <LatestUploads />
          </div>

        </div>

        <main className="pb-28 pl-3 sm:pl-4 lg:pb-16 lg:pl-12">
          {!data && (
            <>
              <RowSkeleton />
              <RowSkeleton />
              <RowSkeleton />
            </>
          )}
          {rails.map((row, i) => (
            <div key={row.title}>
              {i === 1 && <InAppPromos />}
              <Rail title={row.title} items={row.items} {...(row.ranked ? { ranked: true } : {})} />
              {row.title === "Gangster" && !!comingSoon.length && (
                <Rail title="Coming Soon" items={comingSoon} />
              )}
            </div>
          ))}
          {!rails.some((r) => r.title === "Gangster") && !!comingSoon.length && (
            <Rail title="Coming Soon" items={comingSoon} />
          )}
          <MovieBoxFeed />
        </main>

        <SiteFooter />
      </div>
      <MobileNav />
      <AppDownloadBanner />
    </div>
  );
}
