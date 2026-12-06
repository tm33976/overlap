import type { Metadata } from "next";
import { DatabaseView, databaseSummary } from "@/components/database-view";
import { SiteFooter, SiteHeader } from "@/components/site";

export const metadata: Metadata = {
  title: "The database",
  description: "Indian startups and founders behind Overlap: how they were sourced, every fact's source, and how founder emails were found.",
  robots: { index: false, follow: true },
};

export default function DataPage() {
  return (
    <div className="min-h-dvh bg-canvas">
      <SiteHeader />
      <header className="grain relative overflow-hidden bg-night-950 text-cream">
        <div aria-hidden className="pointer-events-none absolute -top-64 left-1/3 h-[640px] w-[1000px] bg-[radial-gradient(closest-side,rgb(242_107_22_/_0.2),transparent)]" />
        <div className="relative mx-auto max-w-6xl px-5 pt-36 pb-16 md:px-8 md:pt-44 md:pb-20">
          <p className="eyebrow flex items-center gap-3 text-brand-300">
            <span className="h-px w-8 bg-brand-400/60" />
            Open data, every source linked
          </p>
          <h1 className="mt-5 font-display text-[56px] leading-[0.95] tracking-[-0.015em] md:text-[84px]">
            The <em className="saffron-text pr-2">database.</em>
          </h1>
          <p className="mt-6 max-w-3xl text-[16px] leading-relaxed text-night-300">{databaseSummary()}</p>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-5 py-14 md:px-8">
        <DatabaseView />
      </main>
      <SiteFooter />
    </div>
  );
}
