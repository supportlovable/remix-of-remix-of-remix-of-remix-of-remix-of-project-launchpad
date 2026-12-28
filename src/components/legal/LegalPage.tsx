import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Sidebar } from "@/components/youku/Sidebar";
import { TopBar } from "@/components/youku/TopBar";
import { MobileNav } from "@/components/youku/MobileNav";
import { SiteFooter } from "@/components/youku/SiteFooter";
import { LEGAL_UPDATED } from "@/lib/legal";

export type LegalSection = { id: string; title: string; body: ReactNode };

/** Plain, server-rendered legal document with a contents list. */
export function LegalPage({
  title,
  intro,
  sections,
  other,
}: {
  title: string;
  intro: ReactNode;
  sections: LegalSection[];
  other: { to: "/privacy" | "/terms"; label: string };
}) {
  return (
    <div className="min-h-screen bg-background">
      <Sidebar />
      <div className="lg:pl-[var(--sidebar-w)]">
        <div className="relative h-[56px] lg:h-[76px]">
          <TopBar />
        </div>
        <main className="mx-auto max-w-3xl px-4 pb-28 sm:px-6 lg:px-8 lg:pb-16">
          <header className="mt-6 border-b border-border pb-6">
            <p className="text-xs font-black uppercase tracking-widest text-primary">MOVIE MAX</p>
            <h1 className="mt-2 text-3xl font-black tracking-tight text-foreground lg:text-4xl">{title}</h1>
            <p className="mt-2 text-sm text-muted-foreground">Last updated: {LEGAL_UPDATED}</p>
            <div className="mt-4 space-y-3 text-[15px] leading-7 text-foreground/90">{intro}</div>
          </header>

          <nav aria-label="Contents" className="mt-6 rounded-xl bg-card p-4 ring-1 ring-border">
            <p className="text-xs font-black uppercase tracking-widest text-muted-foreground">Contents</p>
            <ol className="mt-3 grid gap-1.5 text-sm sm:grid-cols-2">
              {sections.map((s, i) => (
                <li key={s.id}>
                  <a href={`#${s.id}`} className="font-semibold text-foreground/90 hover:text-primary">
                    {i + 1}. {s.title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>

          <article className="legal-doc mt-2">
            {sections.map((s, i) => (
              <section key={s.id} id={s.id} className="scroll-mt-20 border-b border-border/60 py-7 last:border-b-0">
                <h2 className="text-xl font-bold text-foreground">
                  {i + 1}. {s.title}
                </h2>
                <div className="mt-3 space-y-3 text-[15px] leading-7 text-foreground/85 [&_a]:font-semibold [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-2 [&_li]:ml-5 [&_li]:list-disc [&_strong]:text-foreground [&_ul]:space-y-1.5">
                  {s.body}
                </div>
              </section>
            ))}
          </article>

          <p className="mt-6 text-sm text-muted-foreground">
            See also our{" "}
            <Link to={other.to} className="font-semibold text-primary underline underline-offset-2">
              {other.label}
            </Link>
            .
          </p>
        </main>
        <SiteFooter />
      </div>
      <MobileNav />
    </div>
  );
}
