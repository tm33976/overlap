import { cn } from "./ui-static";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn("size-7", className)}>
      <circle cx="12" cy="16" r="8.5" fill="currentColor" opacity="0.35" />
      <circle cx="20" cy="16" r="8.5" fill="currentColor" opacity="0.35" />
      <path d="M16 9.1a8.5 8.5 0 0 1 0 13.8a8.5 8.5 0 0 1 0-13.8Z" fill="currentColor" />
    </svg>
  );
}

export function Logo({ className, tone = "dark" }: { className?: string; tone?: "dark" | "light" }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 font-semibold tracking-tight", tone === "light" ? "text-white" : "text-ink", className)}>
      <LogoMark className={tone === "light" ? "text-white" : "text-brand-600"} />
      <span className="text-[17px]">overlap</span>
    </span>
  );
}
