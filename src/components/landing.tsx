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
    <figure className="relative mx-auto w-full max-w-[520px]">
      <div className="relative aspect-[5/4]">
        <svg viewBox="0 0 500 400" className="absolute inset-0 size-full" aria-hidden>
          <defs>
            <linearGradient id="venn-lens" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#3560ff" stopOpacity="0.32" />
              <stop offset="1" stopColor="#3560ff" stopOpacity="0.16" />
            </linearGradient>
            <clipPath id="venn-clip">
              <circle cx="175" cy="200" r="150" />
            </clipPath>
          </defs>
          <circle cx="175" cy="200" r="150" fill="#eef3ff" fillOpacity="0.7" stroke="#b9ccff" />
          <circle cx="325" cy="200" r="150" fill="#eef3ff" fillOpacity="0.7" stroke="#b9ccff" />
          <circle cx="325" cy="200" r="150" fill="url(#venn-lens)" clipPath="url(#venn-clip)" className="animate-pulse-soft" />
          <path d="M250 70.1A150 150 0 0 1 250 329.9A150 150 0 0 1 250 70.1Z" fill="none" stroke="#5b81ff" strokeWidth="1.2" />
        </svg>

        <div className="absolute top-0 left-0">
          <p className="text-[11px] font-semibold tracking-wide text-muted uppercase">{you.subtitle}</p>
          <p className="mt-0.5 font-display text-2xl leading-none text-ink">{you.title}</p>
        </div>
        <div className="absolute top-0 right-0 text-right">
          <p className="text-[11px] font-semibold tracking-wide text-muted uppercase">{them.subtitle}</p>
          <p className="mt-0.5 font-display text-2xl leading-none text-ink">{them.title}</p>
        </div>

        {you.items.slice(0, 3).map((t, i) => label(t, LEFT[i], "text-[12px] text-slate-600 md:text-[13px]"))}
        {them.items.slice(0, 3).map((t, i) => label(t, RIGHT[i], "text-[12px] text-slate-600 md:text-[13px]"))}
        {shared.slice(0, 4).map((t, i) => label(t, LENS[i], "rounded-full bg-brand-600 px-2.5 py-1 text-[12px] font-medium text-white shadow-[0_4px_12px_-4px_rgb(31_69_240_/_0.6)] md:text-[13px]"))}

        <span className="absolute top-[93%] left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand-50 px-3 py-1 text-xs font-medium whitespace-nowrap text-brand-700 ring-1 ring-brand-100">
          Match {score}/100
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
    <ul aria-hidden={hidden || undefined} className="flex shrink-0 items-center gap-8 pr-8">
      {items.map((name) => (
        <li key={name} className="flex items-center gap-8 font-display text-[26px] whitespace-nowrap text-slate-500">
          {name}
          <span className="size-1.5 rounded-full bg-brand-300" />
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
      <mark key={i} className="rounded-[3px] bg-brand-50 px-0.5 text-brand-800 underline decoration-brand-300 decoration-[1.5px] underline-offset-[3px]">
        {part}
      </mark>
    ) : (
      part
    ),
  );
}

export function Faq({ items }: { items: readonly (readonly [string, ReactNode])[] }) {
  return (
    <div className="divide-y divide-line rounded-2xl border border-line bg-white">
      {items.map(([q, a]) => (
        <details key={q} className="group px-5 py-4">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium text-ink [&::-webkit-details-marker]:hidden">
            {q}
            <Plus className="size-4 shrink-0 text-slate-400 transition-transform group-open:rotate-45" />
          </summary>
          <div className="mt-2 text-sm leading-relaxed text-slate-600">{a}</div>
        </details>
      ))}
    </div>
  );
}

export function SectionHead({ eyebrow, title, children, align = "left", className }: { eyebrow?: string; title: ReactNode; children?: ReactNode; align?: "left" | "center"; className?: string }) {
  return (
    <div className={cn(align === "center" ? "mx-auto max-w-2xl text-center" : "max-w-2xl", className)}>
      {eyebrow && <p className="text-[13px] font-semibold tracking-wide text-brand-600 uppercase">{eyebrow}</p>}
      <h2 className={cn("font-display text-4xl tracking-tight text-ink md:text-5xl", eyebrow && "mt-3")}>{title}</h2>
      {children && <div className="mt-4 text-[15px] leading-relaxed text-slate-600">{children}</div>}
    </div>
  );
}
