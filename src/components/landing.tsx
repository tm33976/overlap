import { Plus } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "./ui-static";

export type VennData = {
  you: { title: string; subtitle: string; items: string[] };
  them: { title: string; subtitle: string; items: string[] };
  shared: string[];
  score: number;
};

// Positions are percentages of a 500 x 400 viewBox: circles at x 175 and 325,
// radius 150, so the lens spans x 175-325 and is widest at y 200.
const LEFT = [
  [21, 33],
  [18, 50],
  [21, 67],
];
const RIGHT = [
  [79, 33],
  [82, 50],
  [79, 67],
];
const LENS = [
  [50, 31],
  [50, 43.5],
  [50, 56.5],
  [50, 69],
];

export function Venn({ you, them, shared, score }: VennData) {
  const label = (text: string, [x, y]: number[], className: string) => (
    <span key={text} className={cn("absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap", className)} style={{ left: `${x}%`, top: `${y}%` }}>
      {text}
    </span>
  );
  return (
    <figure className="relative mx-auto w-full max-w-[560px]">
      <div className="relative aspect-[5/4]">
        <svg viewBox="0 0 500 400" className="absolute inset-0 size-full" aria-hidden>
          <defs>
            <radialGradient id="venn-fill" cx="50%" cy="35%" r="75%">
              <stop offset="0" stopColor="#fff" stopOpacity="0.07" />
              <stop offset="1" stopColor="#fff" stopOpacity="0.01" />
            </radialGradient>
            <linearGradient id="venn-lens" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#ff8a3d" stopOpacity="0.42" />
              <stop offset="1" stopColor="#f26b16" stopOpacity="0.14" />
            </linearGradient>
            <clipPath id="venn-clip">
              <circle cx="175" cy="200" r="150" />
            </clipPath>
          </defs>
          <circle cx="175" cy="200" r="150" fill="url(#venn-fill)" stroke="rgb(255 255 255 / 0.2)" />
          <circle cx="325" cy="200" r="150" fill="url(#venn-fill)" stroke="rgb(255 255 255 / 0.2)" />
          <circle cx="325" cy="200" r="150" fill="url(#venn-lens)" clipPath="url(#venn-clip)" className="animate-pulse-soft" />
          <path d="M250 70.1A150 150 0 0 1 250 329.9A150 150 0 0 1 250 70.1Z" fill="none" stroke="#ff8a3d" strokeOpacity="0.6" strokeWidth="1.2" />
          <circle cx="175" cy="200" r="168" fill="none" stroke="rgb(255 255 255 / 0.06)" strokeDasharray="2 6" />
          <circle cx="325" cy="200" r="168" fill="none" stroke="rgb(255 255 255 / 0.06)" strokeDasharray="2 6" />
        </svg>

        <div className="absolute top-0 left-0">
          <p className="eyebrow text-night-400">{you.subtitle}</p>
          <p className="mt-1 font-display text-2xl leading-none text-cream">{you.title}</p>
        </div>
        <div className="absolute top-0 right-0 text-right">
          <p className="eyebrow text-night-400">{them.subtitle}</p>
          <p className="mt-1 font-display text-2xl leading-none text-cream">{them.title}</p>
        </div>

        {you.items.slice(0, 3).map((t, i) => label(t, LEFT[i], "text-[12px] text-night-300 md:text-[13px]"))}
        {them.items.slice(0, 3).map((t, i) => label(t, RIGHT[i], "text-[12px] text-night-300 md:text-[13px]"))}
        {shared.slice(0, 4).map((t, i) =>
          label(t, LENS[i], "rounded-full border border-brand-400/40 bg-night-950/60 px-2.5 py-1 text-[12px] font-medium text-brand-200 shadow-[0_0_24px_-6px_rgb(242_107_22_/_0.7)] backdrop-blur-sm md:text-[13px]"),
        )}

        <span className="absolute top-[93%] left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/10 bg-night-900/90 px-3 py-1.5 font-mono text-[11px] tracking-wider whitespace-nowrap text-night-300 uppercase">
          Match <b className="font-medium text-brand-300">{score}</b>/100
        </span>
      </div>
      <figcaption className="sr-only">
        What you share with {them.title}: {shared.join(", ")}.
      </figcaption>
    </figure>
  );
}

export function Marquee({ items }: { items: string[] }) {
  const row = (hidden: boolean) => (
    <ul aria-hidden={hidden || undefined} className="flex shrink-0 items-center gap-10 pr-10">
      {items.map((name) => (
        <li key={name} className="flex items-center gap-10 font-display text-[28px] whitespace-nowrap text-ink/80 italic">
          {name}
          <span className="size-1.5 rounded-full bg-brand-500/70" />
        </li>
      ))}
    </ul>
  );
  return (
    <div className="overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)]">
      <div className="flex w-max animate-marquee hover:[animation-play-state:paused]">
        {row(false)}
        {row(true)}
      </div>
    </div>
  );
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function Highlighted({ text, terms }: { text: string; terms: string[] }) {
  const list = [...new Set(terms.filter((t) => t.length > 1 && text.includes(t)))].sort((a, b) => b.length - a.length);
  if (!list.length) return text;
  const re = new RegExp(`(${list.map(escapeRe).join("|")})`, "g");
  return text.split(re).map((part, i) =>
    list.includes(part) ? (
      <mark key={i} className="rounded-[3px] bg-brand-100/80 px-0.5 text-ink underline decoration-brand-400 decoration-[1.5px] underline-offset-[3px]">
        {part}
      </mark>
    ) : (
      part
    ),
  );
}

export function Faq({ items }: { items: readonly (readonly [string, ReactNode])[] }) {
  return (
    <div className="divide-y divide-line border-y border-line">
      {items.map(([q, a]) => (
        <details key={q} className="group py-5">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-6 font-display text-[22px] leading-snug text-ink [&::-webkit-details-marker]:hidden">
            {q}
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-line text-slate-500 transition-transform duration-300 group-open:rotate-45 group-open:border-brand-300 group-open:text-brand-600">
              <Plus className="size-4" />
            </span>
          </summary>
          <div className="mt-3 max-w-2xl text-[15px] leading-relaxed text-slate-600">{a}</div>
        </details>
      ))}
    </div>
  );
}

export function SectionHead({ eyebrow, title, children, tone = "dark", className }: { eyebrow: string; title: ReactNode; children?: ReactNode; tone?: "dark" | "light"; className?: string }) {
  return (
    <div className={cn("max-w-2xl", className)}>
      <p className={cn("eyebrow flex items-center gap-3", tone === "dark" ? "text-brand-300" : "text-brand-700")}>
        <span className={cn("h-px w-8", tone === "dark" ? "bg-brand-400/60" : "bg-brand-600/50")} />
        {eyebrow}
      </p>
      <h2 className={cn("mt-5 font-display text-[44px] leading-[1.02] tracking-[-0.01em] md:text-[60px]", tone === "dark" ? "text-cream" : "text-ink")}>{title}</h2>
      {children && <div className={cn("mt-5 text-[16px] leading-relaxed", tone === "dark" ? "text-night-300" : "text-slate-600")}>{children}</div>}
    </div>
  );
}
