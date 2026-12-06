"use client";

import { CheckCircle2, Database, FileUser, Info, KanbanSquare, Mail, Settings, Users, XCircle } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { useStore } from "@/lib/store";
import { useHydrated, useNow, useToasts } from "@/lib/use-data";
import { LogoMark } from "./logo";
import { cn } from "./ui";

const NAV = [
  { href: "/app/onboarding", label: "Profile", icon: FileUser },
  { href: "/app/people", label: "People", icon: Users },
  { href: "/app/drafts", label: "Drafts", icon: Mail },
  { href: "/app/tracker", label: "Tracker", icon: KanbanSquare },
  { href: "/app/data", label: "Data", icon: Database },
  { href: "/app/settings", label: "Settings", icon: Settings },
] as const;

function useCounts() {
  const drafts = useStore((s) => s.drafts);
  const outreach = useStore((s) => s.outreach);
  const now = useNow();
  const pendingDrafts = Object.values(drafts).filter((d) => d.status !== "sent").length;
  const due = Object.values(outreach).filter((o) => o.stage === "sent" && o.followUpAt && now && o.followUpAt <= now).length;
  return { "/app/drafts": pendingDrafts, "/app/tracker": due } as Record<string, number>;
}

function Sidebar() {
  const pathname = usePathname();
  const hydrated = useHydrated();
  const counts = useCounts();
  return (
    <nav aria-label="App" className="grain z-20 flex shrink-0 bg-night-950 max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:h-16 max-md:border-t max-md:border-white/10 md:h-dvh md:w-[78px] md:flex-col">
      <Link href="/" className="hidden h-16 items-center justify-center text-cream md:flex" aria-label="Overlap home">
        <LogoMark />
      </Link>
      <ul className="flex flex-1 items-stretch justify-around md:flex-col md:justify-start md:gap-1 md:px-2 md:pt-2">
        {NAV.map(({ href, label, icon: Icon }) => {
          const active = pathname.startsWith(href);
          const count = hydrated ? counts[href] : 0;
          return (
            <li key={href} className="flex-1 md:flex-none">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex h-full flex-col items-center justify-center gap-1 rounded-xl py-2 text-[11px] font-medium transition-colors md:h-auto",
                  active ? "text-brand-300 md:bg-white/[0.07]" : "text-night-400 hover:bg-white/[0.04] hover:text-cream",
                )}
              >
                {active && <span aria-hidden className="absolute top-1/2 left-[-8px] hidden h-6 w-[3px] -translate-y-1/2 rounded-r-full bg-brand-400 md:block" />}
                <Icon className="size-[19px]" strokeWidth={1.75} aria-hidden />
                {label}
                {count > 0 && (
                  <span className="absolute top-1 right-[calc(50%-20px)] min-w-4 rounded-full bg-brand-500 px-1 text-center text-[10px] leading-4 font-semibold text-night-950">{count}</span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function Toaster() {
  const { toasts, dismiss } = useToasts();
  return (
    <div aria-live="polite" className="pointer-events-none fixed right-4 bottom-20 z-50 flex w-[min(380px,calc(100vw-2rem))] flex-col gap-2 md:bottom-4">
      {toasts.map((t) => (
        <div key={t.id} className="pointer-events-auto flex animate-rise items-start gap-2.5 rounded-xl border border-line bg-white p-3 text-sm shadow-lg">
          {t.tone === "success" ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" /> : t.tone === "error" ? <XCircle className="mt-0.5 size-4 shrink-0 text-rose-600" /> : <Info className="mt-0.5 size-4 shrink-0 text-brand-600" />}
          <div className="flex-1">
            <p className="text-ink">{t.text}</p>
            {t.action && (
              <a href={t.action.href} target="_blank" rel="noreferrer" className="mt-1 inline-block text-[13px] font-medium text-brand-700 hover:underline">
                {t.action.label} →
              </a>
            )}
          </div>
          <button onClick={() => dismiss(t.id)} className="text-slate-400 hover:text-slate-700" aria-label="Dismiss">
            <XCircle className="size-4" />
          </button>
        </div>
      ))}
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="space-y-4 p-6" aria-busy="true" aria-label="Loading">
      <div className="skeleton h-7 w-56" />
      <div className="skeleton h-4 w-80" />
      <div className="mt-6 space-y-2">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="skeleton h-12 w-full" />
        ))}
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const hydrated = useHydrated();
  return (
    <div className="flex h-dvh overflow-hidden bg-canvas max-md:flex-col">
      <Sidebar />
      {/* relative: absolutely positioned descendants (sr-only inputs) must stay inside this scroller, or they make the whole window scroll. */}
      <main className="relative min-w-0 flex-1 overflow-x-hidden overflow-y-auto max-md:pb-16">{hydrated ? <Suspense fallback={<PageSkeleton />}>{children}</Suspense> : <PageSkeleton />}</main>
      <Toaster />
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-3 border-b border-line bg-canvas px-5 pt-6 pb-4 md:px-7">
      <div>
        <h1 className="font-display text-[32px] leading-none tracking-[-0.01em] text-ink">{title}</h1>
        {subtitle && <p className="mt-1.5 text-[13px] text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
