import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { Logo } from "./logo";

export const REPO_URL = "https://github.com/tm33976/overlap";
export const METHOD_URL = `${REPO_URL}/blob/main/docs/METHODOLOGY.md`;

const navLink = "rounded-full px-3 py-2 text-night-300 transition-colors hover:text-cream";

export function SiteHeader() {
  return (
    <header className="fixed inset-x-0 top-0 z-40 px-3 pt-3 md:pt-4">
      <div className="mx-auto flex max-w-5xl items-center justify-between rounded-full border border-white/10 bg-night-950/85 py-1.5 pr-1.5 pl-4 shadow-[0_10px_40px_-12px_rgb(0_0_0_/_0.6)] backdrop-blur-xl md:pl-5">
        <Link href="/" aria-label="Overlap home" className="flex items-center gap-3">
          <Logo tone="light" />
          <span className="hidden border-l border-white/15 pl-3 font-display text-[15px] text-night-400 italic lg:inline">a Proofr assignment</span>
        </Link>
        <nav className="flex items-center gap-0.5 text-[13px]" aria-label="Site">
          <Link href="/#how" className={`${navLink} max-md:hidden`}>
            How it works
          </Link>
          <Link href="/#emails" className={`${navLink} max-md:hidden`}>
            Finding emails
          </Link>
          <Link href="/data" className={`${navLink} max-sm:hidden`}>
            Database
          </Link>
          <a href={REPO_URL} target="_blank" rel="noreferrer" className={`${navLink} max-lg:hidden`}>
            GitHub
          </a>
          <Link href="/app" className="btn-saffron ml-1 rounded-full px-4 py-2 font-medium">
            Try it free
          </Link>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  const col = "flex items-center gap-1 text-night-300 transition-colors hover:text-cream";
  return (
    <footer className="grain border-t border-white/5 bg-night-950 text-night-400">
      <div className="mx-auto max-w-6xl px-5 pt-16 pb-10 md:px-8">
        <div className="flex flex-wrap items-start justify-between gap-10 border-b border-white/10 pb-12">
          <div className="max-w-sm">
            <Logo tone="light" />
            <p className="mt-4 text-sm leading-relaxed">Cold emails to Indian startup founders, written from what you genuinely share. Local-first, open-source models, no API keys.</p>
          </div>
          <nav className="grid grid-cols-2 gap-x-14 gap-y-2.5 text-sm" aria-label="Footer">
            <Link href="/app" className={col}>
              Open the app
            </Link>
            <a href={METHOD_URL} target="_blank" rel="noreferrer" className={col}>
              Methodology <ArrowUpRight className="size-3.5" />
            </a>
            <Link href="/data" className={col}>
              The database
            </Link>
            <a href={REPO_URL} target="_blank" rel="noreferrer" className={col}>
              Source code <ArrowUpRight className="size-3.5" />
            </a>
            <Link href="/#emails" className={col}>
              Finding emails
            </Link>
            <Link href="/#faq" className={col}>
              Questions
            </Link>
          </nav>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 pt-6 text-xs">
          <span>Built by Tushar Mishra for the Proofr founding engineer assignment. Not affiliated with Mapped.</span>
          <span className="font-mono tracking-wider uppercase">No founder was emailed by this tool</span>
        </div>
      </div>
    </footer>
  );
}
