"use client";

import { Loader2, X } from "lucide-react";
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from "react";
import type { CandidateStatus } from "@/lib/types";
import { cn } from "./ui-static";

export { cn };

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "subtle" | "danger" | "destructive";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
  icon?: ReactNode;
};

export function Button({ variant = "secondary", size = "md", loading, icon, className, children, disabled, ...rest }: ButtonProps) {
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded-lg font-medium whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-50",
        size === "sm" && "h-8 px-2.5 text-[13px]",
        size === "md" && "h-9 px-3.5 text-sm",
        size === "lg" && "h-11 px-5 text-[15px]",
        variant === "primary" && "bg-brand-600 text-white shadow-[0_1px_2px_rgb(31_69_240_/_0.4),inset_0_1px_0_rgb(255_255_255_/_0.15)] hover:bg-brand-700",
        variant === "secondary" && "border border-line bg-white text-ink shadow-[0_1px_2px_rgb(15_23_42_/_0.05)] hover:bg-slate-50",
        variant === "ghost" && "text-slate-600 hover:bg-slate-100 hover:text-ink",
        variant === "subtle" && "bg-brand-50 text-brand-700 hover:bg-brand-100",
        variant === "danger" && "border border-rose-200 bg-white text-rose-600 hover:bg-rose-50",
        variant === "destructive" && "bg-rose-600 text-white shadow-[0_1px_2px_rgb(225_29_72_/_0.4),inset_0_1px_0_rgb(255_255_255_/_0.15)] hover:bg-rose-700",
        className,
      )}
    >
      {loading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : icon}
      {children}
    </button>
  );
}

const BADGE_TONES = {
  neutral: "bg-slate-100 text-slate-700 ring-slate-200",
  brand: "bg-brand-50 text-brand-700 ring-brand-100",
  green: "bg-emerald-50 text-emerald-700 ring-emerald-100",
  amber: "bg-amber-50 text-amber-800 ring-amber-100",
  red: "bg-rose-50 text-rose-700 ring-rose-100",
  violet: "bg-violet-50 text-violet-700 ring-violet-100",
} as const;

export function Badge({ tone = "neutral", children, className, title }: { tone?: keyof typeof BADGE_TONES; children: ReactNode; className?: string; title?: string }) {
  return (
    <span title={title} className={cn("inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset", BADGE_TONES[tone], className)}>
      {children}
    </span>
  );
}

export function Chip({ children, onRemove, active, onClick }: { children: ReactNode; onRemove?: () => void; active?: boolean; onClick?: () => void }) {
  const base = "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[13px] transition-colors";
  if (onClick) {
    return (
      <button type="button" onClick={onClick} aria-pressed={active} className={cn(base, active ? "border-brand-300 bg-brand-50 text-brand-700" : "border-line bg-white text-slate-700 hover:border-slate-300")}>
        {children}
      </button>
    );
  }
  return (
    <span className={cn(base, "border-line bg-white text-slate-700")}>
      {children}
      {onRemove && (
        <button type="button" onClick={onRemove} className="-mr-1 rounded-full p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Remove">
          <X className="size-3" />
        </button>
      )}
    </span>
  );
}

export function Input({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...rest}
      className={cn(
        "h-9 w-full rounded-lg border border-line bg-white px-3 text-sm text-ink shadow-[0_1px_2px_rgb(15_23_42_/_0.04)] placeholder:text-slate-400 focus:border-brand-400 focus:ring-3 focus:ring-brand-100 focus:outline-none",
        className,
      )}
    />
  );
}

export function Textarea({ className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      {...rest}
      className={cn(
        "w-full rounded-lg border border-line bg-white px-3 py-2 text-sm leading-relaxed text-ink shadow-[0_1px_2px_rgb(15_23_42_/_0.04)] placeholder:text-slate-400 focus:border-brand-400 focus:ring-3 focus:ring-brand-100 focus:outline-none",
        className,
      )}
    />
  );
}

export function Field({ label, hint, children, className }: { label: string; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={cn("block", className)}>
      <span className="mb-1.5 block text-[13px] font-medium text-slate-700">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

export function Segmented<T extends string>({ value, onChange, options, label, size = "md" }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; label: string; size?: "sm" | "md" }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-lg bg-slate-100 p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "rounded-md font-medium transition-colors",
            size === "sm" ? "px-2 py-1 text-xs" : "px-3 py-1.5 text-[13px]",
            value === o.value ? "bg-white text-ink shadow-[0_1px_2px_rgb(15_23_42_/_0.12)]" : "text-slate-500 hover:text-ink",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

const AVATAR_COLORS = ["bg-sky-100 text-sky-800", "bg-violet-100 text-violet-800", "bg-emerald-100 text-emerald-800", "bg-amber-100 text-amber-800", "bg-rose-100 text-rose-800", "bg-indigo-100 text-indigo-800", "bg-teal-100 text-teal-800", "bg-orange-100 text-orange-800"];

export function Avatar({ name, size = "md" }: { name: string; size?: "sm" | "md" | "lg" }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full font-semibold",
        AVATAR_COLORS[h % AVATAR_COLORS.length],
        size === "sm" && "size-7 text-[11px]",
        size === "md" && "size-9 text-xs",
        size === "lg" && "size-14 text-lg",
      )}
    >
      {initials}
    </span>
  );
}

export function ScoreBar({ score }: { score: number }) {
  return (
    <span className="inline-flex items-center gap-2" title={`Match score ${score} of 100`}>
      <span className="h-1.5 w-14 overflow-hidden rounded-full bg-slate-100">
        <span className="block h-full rounded-full bg-brand-500" style={{ width: `${Math.max(4, score)}%` }} />
      </span>
      <span className="w-6 text-xs font-medium text-slate-600 tabular-nums">{score}</span>
    </span>
  );
}

const STATUS_META: Record<CandidateStatus, { label: string; tone: keyof typeof BADGE_TONES; help: string }> = {
  published: { label: "Published", tone: "brand", help: "Printed on a public page: the founder's own site, a talk, a paper, a filing or the company's DNS." },
  verified: { label: "Verified", tone: "green", help: "An independent check confirms this exact mailbox: a Gravatar account, an OpenPGP key, or a mail server that rejects made-up addresses." },
  likely: { label: "Likely", tone: "amber", help: "Matches the address format this company is known to use." },
  guess: { label: "Pattern guess", tone: "neutral", help: "Most common founder format; not yet confirmed." },
  risky: { label: "Risky", tone: "violet", help: "Domain accepts every address, so it cannot be confirmed." },
  invalid: { label: "Invalid", tone: "red", help: "Domain has no mail server or the mailbox was rejected." },
};

export function EmailStatus({ status, className }: { status: CandidateStatus; className?: string }) {
  const m = STATUS_META[status];
  return (
    <Badge tone={m.tone} title={m.help} className={className}>
      {m.label}
    </Badge>
  );
}

export function emailStatusHelp(status: CandidateStatus): string {
  return STATUS_META[status].help;
}

export function EmptyState({ icon, title, children, action }: { icon?: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
      {icon && <div className="mb-3 rounded-full bg-slate-100 p-3 text-slate-500">{icon}</div>}
      <h3 className="text-[15px] font-semibold text-ink">{title}</h3>
      {children && <div className="mt-1 max-w-sm text-sm text-muted">{children}</div>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function SourceLink({ href, children }: { href?: string | null; children?: ReactNode }) {
  if (!href) return null;
  let host = href;
  try {
    host = new URL(href).hostname.replace(/^www\./, "");
  } catch {
    // keep raw
  }
  return (
    <a href={href} target="_blank" rel="noreferrer noopener" className="text-xs text-slate-400 underline decoration-slate-300 underline-offset-2 hover:text-brand-600" title={href}>
      {children ?? host}
    </a>
  );
}
