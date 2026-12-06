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
      <div className="border-b border-line bg-white">
        <SiteHeader tone="dark" />
      </div>
      <main className="mx-auto max-w-6xl px-5 py-10 md:px-8">
        <h1 className="font-display text-5xl tracking-tight text-ink">The database</h1>
        <p className="mt-3 mb-8 max-w-3xl text-[15px] leading-relaxed text-slate-600">{databaseSummary()}</p>
        <DatabaseView />
      </main>
      <SiteFooter />
    </div>
  );
}
