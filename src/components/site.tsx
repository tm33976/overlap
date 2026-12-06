import Link from "next/link";
import { Logo } from "./logo";
import { cn } from "./ui-static";

export const REPO_URL = "https://github.com/tm33976/overlap";
export const METHOD_URL = `${REPO_URL}/blob/main/docs/METHODOLOGY.md`;

export function SiteHeader({ tone = "light" }: { tone?: "light" | "dark" }) {
  const link = cn("text-sm transition-colors", tone === "light" ? "text-white/85 hover:text-white" : "text-slate-600 hover:text-ink");
  return (
    <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between px-5 py-5 md:px-8">
      <Link href="/" aria-label="Overlap home">
        <Logo tone={tone === "light" ? "light" : "dark"} />
      </Link>
      <nav className="flex items-center gap-5" aria-label="Site">
        <Link href="/#how" className={cn(link, "max-md:hidden")}>
          How it works
        </Link>
        <Link href="/#emails" className={cn(link, "max-md:hidden")}>
          Finding emails
        </Link>
        <Link href="/app/data" className={link}>
          Database
        </Link>
        <a href={REPO_URL} className={cn(link, "max-sm:hidden")} target="_blank" rel="noreferrer">
          GitHub
        </a>
        <Link href="/app" className={cn("rounded-lg px-3.5 py-2 text-sm font-medium transition-colors", tone === "light" ? "bg-white text-brand-700 hover:bg-brand-50" : "bg-brand-600 text-white hover:bg-brand-700")}>
          Try it out
        </Link>
      </nav>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-8 text-[13px] text-muted md:px-8">
        <div className="flex items-center gap-3">
          <Logo />
          <span>Built by Tushar Mishra for the Proofr founding engineer assignment. Not affiliated with Mapped.</span>
        </div>
        <nav className="flex gap-4" aria-label="Footer">
          <Link href="/app/data" className="hover:text-ink">
            Database
          </Link>
          <Link href="/app" className="hover:text-ink">
            App
          </Link>
          <a href={METHOD_URL} target="_blank" rel="noreferrer" className="hover:text-ink">
            Methodology
          </a>
          <a href={REPO_URL} target="_blank" rel="noreferrer" className="hover:text-ink">
            Source
          </a>
        </nav>
      </div>
    </footer>
  );
}
