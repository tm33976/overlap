import { cn } from "./ui-static";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn("size-7", className)}>
      <defs>
        <linearGradient id="overlap-lens" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffa66d" />
          <stop offset="1" stopColor="#f26b16" />
        </linearGradient>
      </defs>
      <circle cx="12" cy="16" r="8.25" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="20" cy="16" r="8.25" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M16 8.785A8.25 8.25 0 0 1 16 23.215A8.25 8.25 0 0 1 16 8.785Z" fill="url(#overlap-lens)" />
    </svg>
  );
}

export function Logo({ className, tone = "dark" }: { className?: string; tone?: "dark" | "light" }) {
  return (
    <span className={cn("inline-flex items-center gap-2", tone === "light" ? "text-cream" : "text-ink", className)}>
      <LogoMark />
      <span className="font-display text-[23px] leading-none tracking-tight">Overlap</span>
    </span>
  );
}
