import type { ReactNode } from "react";
import { Link, NavLink } from "react-router";
import { cn } from "@repo/ui/lib/utils";
import { Wordmark } from "@/components/brand";
import { LEGAL } from "@/lib/legal";

export type LegalSection = { id: string; title: string; body: ReactNode };

const DOCS = [
  { to: "/privacy", label: "Privacy Policy", short: "Privacy" },
  { to: "/terms", label: "Terms of Service", short: "Terms" },
];

export function LegalLayout({
  title,
  intro,
  sections,
}: {
  title: string;
  intro: ReactNode;
  sections: LegalSection[];
}) {
  return (
    <div className="min-h-svh bg-paper font-sans text-ink">
      <header className="border-b border-ink/8">
        <div className="mx-auto flex h-16 max-w-[1120px] items-center justify-between px-6 sm:px-8">
          <Link to="/" className="rounded-md focus-visible:ring-3 focus-visible:ring-ink/20 focus-visible:outline-none">
            <Wordmark />
          </Link>
          <nav className="flex items-center gap-1 text-sm">
            {DOCS.map((doc) => (
              <NavLink
                key={doc.to}
                to={doc.to}
                className={({ isActive }) =>
                  cn(
                    "rounded-md px-3 py-1.5 whitespace-nowrap transition-colors",
                    isActive ? "bg-paper-raised text-ink" : "text-ink-2 hover:text-ink",
                  )
                }
              >
                <span className="hidden sm:inline">{doc.label}</span>
                <span className="sm:hidden">{doc.short}</span>
              </NavLink>
            ))}
          </nav>
        </div>
      </header>

      <div className="mx-auto grid max-w-[1120px] gap-12 px-6 py-16 sm:px-8 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-16 lg:py-24">
        <aside className="hidden lg:block">
          <nav className="sticky top-8">
            <p className="mb-3 text-xs text-ink-3">On this page</p>
            <ol className="space-y-1 border-l border-ink/8">
              {sections.map((s) => (
                <li key={s.id}>
                  <a
                    href={`#${s.id}`}
                    className="-ml-px block border-l border-transparent py-1 pl-4 text-sm text-ink-2 transition-colors hover:border-ink/40 hover:text-ink"
                  >
                    {s.title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        </aside>

        <article className="max-w-[680px] animate-rise">
          <p className="font-mono text-xs text-ink-3">Effective {LEGAL.effectiveDate}</p>
          <h1 className="mt-4 font-serif text-[44px] leading-[1.04] tracking-[-0.02em] sm:text-[56px]">
            {title}
          </h1>
          <div className="mt-6 text-[17px] leading-7 text-ink-2">{intro}</div>

          <div className="mt-16 space-y-14">
            {sections.map((s, i) => (
              <section key={s.id} id={s.id} className="scroll-mt-8">
                <h2 className="flex items-baseline gap-3 text-xl font-medium tracking-tight">
                  <span className="font-mono text-xs text-ink-3 tabular-nums">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  {s.title}
                </h2>
                <div className="legal-prose mt-4 space-y-4 text-[15px] leading-7 text-ink-2">
                  {s.body}
                </div>
              </section>
            ))}
          </div>

          <footer className="mt-20 border-t border-ink/8 pt-8 text-sm text-ink-3">
            Questions about this document? Write to{" "}
            <span className="text-ink-2">{LEGAL.contactEmail}</span>
          </footer>
        </article>
      </div>
    </div>
  );
}

/** Small helpers so the policy text stays readable in JSX. */
export function List({ children }: { children: ReactNode }) {
  return <ul className="space-y-2 pl-5 marker:text-ink-3 [list-style:disc]">{children}</ul>;
}

export function Callout({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-xl border border-moss/20 bg-moss-soft/60 px-5 py-4 text-ink">
      {children}
    </div>
  );
}

export function Strong({ children }: { children: ReactNode }) {
  return <span className="font-medium text-ink">{children}</span>;
}
