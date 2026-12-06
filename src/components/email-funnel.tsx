import type { CandidateStatus, Database, EmailFunnel } from "@/lib/types";
import { cn } from "./ui-static";

const STATUS: { key: CandidateStatus; label: string; hint: string; color: string }[] = [
  { key: "verified", label: "Verified", hint: "an independent source confirms the mailbox", color: "bg-emerald-400" },
  { key: "published", label: "Published", hint: "the founder or company printed it", color: "bg-brand-400" },
  { key: "likely", label: "Likely", hint: "fits a format the company itself publishes", color: "bg-amber-200" },
  { key: "guess", label: "Ranked guess", hint: "best calibrated pattern, unconfirmed", color: "bg-night-600" },
  { key: "risky", label: "Risky", hint: "catch-all domain, cannot be confirmed", color: "bg-rose-400" },
];

export type EvidenceExample = { masked: string; company: string; how: string };

const EXAMPLE_KINDS: [RegExp, string][] = [
  [/Gravatar/, "Gravatar account"],
  [/DNS record/, "the company's DMARC record"],
  [/arXiv/, "author block of an arXiv paper"],
  [/own site/, "a post on their own site"],
  [/MCA company filing/, "MCA company filing"],
];

// One founder per kind of evidence, masked: the landing page shows how
// addresses were found without listing them.
export function evidenceExamples(db: Database): EvidenceExample[] {
  const companies = new Map(db.companies.map((c) => [c.id, c.name]));
  const out: EvidenceExample[] = [];
  const used = new Set<string>();
  for (const [re, how] of EXAMPLE_KINDS) {
    const p = db.people.find((x) => x.current && !used.has(x.id) && (x.email.best?.status === "verified" || x.email.best?.status === "published") && re.test(x.email.best.why));
    if (!p?.email.best) continue;
    used.add(p.id);
    const [local, domain] = p.email.best.address.split("@");
    out.push({ masked: `${local[0]}${"•".repeat(Math.max(3, local.length - 1))}@${domain}`, company: companies.get(p.companyId) ?? "", how });
  }
  return out.slice(0, 4);
}

export function EmailFunnelView({ funnel, examples = [], className }: { funnel: EmailFunnel; examples?: EvidenceExample[]; className?: string }) {
  const total = funnel.founders || 1;
  const confirmed = funnel.best.verified + funnel.best.published;
  const shown = STATUS.filter((s) => funnel.best[s.key]);
  return (
    <div className={cn("grid gap-5 lg:grid-cols-[1fr_1.2fr]", className)}>
      <div className="flex flex-col rounded-3xl border border-white/10 bg-night-900/80 p-7">
        <p className="eyebrow text-night-400">Best address per current founder</p>
        <p className="mt-5 font-display text-[72px] leading-none text-cream tabular-nums">
          {confirmed}
          <span className="text-[40px] text-night-600"> / {funnel.founders}</span>
        </p>
        <p className="mt-2 text-sm text-night-300">founders with an address that was published or independently verified</p>
        <div className="mt-7 flex h-2.5 gap-0.5 overflow-hidden rounded-full" role="img" aria-label={shown.map((s) => `${s.label}: ${funnel.best[s.key]}`).join(", ")}>
          {shown.map((s) => (
            <span key={s.key} className={cn("h-full first:rounded-l-full last:rounded-r-full", s.color)} style={{ width: `${(funnel.best[s.key] / total) * 100}%` }} />
          ))}
        </div>
        <ul className="mt-6 mb-8 space-y-3">
          {shown.map((s) => (
            <li key={s.key} className="flex items-baseline justify-between gap-4 text-sm">
              <span className="flex items-baseline gap-2.5">
                <span className={cn("size-2 shrink-0 translate-y-[-1px] rounded-full", s.color)} />
                <span>
                  <span className="text-cream">{s.label}</span> <span className="text-night-400">· {s.hint}</span>
                </span>
              </span>
              <span className="font-mono text-night-300 tabular-nums">{funnel.best[s.key]}</span>
            </li>
          ))}
        </ul>
        {examples.length > 0 && (
          <div className="mt-8">
            <p className="eyebrow text-night-400">How some were found</p>
            <ul className="mt-3 divide-y divide-white/[0.07]">
              {examples.map((e) => (
                <li key={e.masked} className="flex items-baseline justify-between gap-4 py-2.5 text-[13px]">
                  <span className="font-mono text-[12px] text-cream">{e.masked}</span>
                  <span className="text-right text-night-400">{e.how}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        <p className="mt-auto border-t border-white/10 pt-5 text-[13px] leading-relaxed text-night-400">
          {funnel.candidates} candidate addresses generated and ranked. The app shows the best one with its evidence, and you can pick another before sending.
        </p>
      </div>
      <ol className="grid gap-px overflow-hidden rounded-3xl border border-white/10 bg-white/10 sm:grid-cols-2">
        {funnel.methods.map((m, i) => (
          <li key={m.id} className="bg-night-900 p-5">
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-mono text-[11px] text-brand-300">{String(i + 1).padStart(2, "0")}</span>
              <span className="text-right font-mono text-[11px] text-night-300 tabular-nums">
                {m.found || m.checked ? (
                  <>
                    {m.found}
                    {m.checked ? <span className="text-night-400"> / {m.checked}</span> : null} {m.found === 1 && !m.checked ? m.unit.replace(/s$/, "") : m.unit}
                  </>
                ) : (
                  <span className="text-night-400">{m.unit}</span>
                )}
              </span>
            </div>
            <p className="mt-3 text-[15px] font-medium text-cream">{m.label}</p>
            <p className="mt-1 text-[13px] leading-relaxed text-night-400">{m.detail}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
