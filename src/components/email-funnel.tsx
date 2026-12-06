import type { CandidateStatus, Database, EmailFunnel } from "@/lib/types";
import { cn } from "./ui-static";

const STATUS: { key: CandidateStatus; label: string; hint: string; color: string }[] = [
  { key: "verified", label: "Verified", hint: "an independent source confirms the mailbox", color: "bg-emerald-500" },
  { key: "published", label: "Published", hint: "the founder or company printed it", color: "bg-brand-500" },
  { key: "likely", label: "Likely", hint: "fits a format the company itself publishes", color: "bg-amber-400" },
  { key: "guess", label: "Ranked guess", hint: "best calibrated pattern, unconfirmed", color: "bg-slate-300" },
  { key: "risky", label: "Risky", hint: "catch-all domain, cannot be confirmed", color: "bg-violet-400" },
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
      <div className="card flex flex-col p-6">
        <p className="text-xs font-semibold tracking-wide text-muted uppercase">Best address per current founder</p>
        <p className="mt-4 text-5xl font-semibold tracking-tight text-ink tabular-nums">
          {confirmed}
          <span className="text-2xl font-medium text-slate-400"> / {funnel.founders}</span>
        </p>
        <p className="mt-1.5 text-sm text-slate-600">founders with an address that was published or independently verified</p>
        <div className="mt-6 flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-slate-100" role="img" aria-label={shown.map((s) => `${s.label}: ${funnel.best[s.key]}`).join(", ")}>
          {shown.map((s) => (
            <span key={s.key} className={cn("h-full first:rounded-l-full last:rounded-r-full", s.color)} style={{ width: `${(funnel.best[s.key] / total) * 100}%` }} />
          ))}
        </div>
        <ul className="mt-5 mb-6 space-y-2.5">
          {shown.map((s) => (
            <li key={s.key} className="flex items-baseline justify-between gap-4 text-sm">
              <span className="flex items-baseline gap-2.5">
                <span className={cn("size-2 shrink-0 translate-y-[-1px] rounded-full", s.color)} />
                <span>
                  <span className="font-medium text-ink">{s.label}</span> <span className="text-muted">· {s.hint}</span>
                </span>
              </span>
              <span className="font-medium text-slate-700 tabular-nums">{funnel.best[s.key]}</span>
            </li>
          ))}
        </ul>
        {examples.length > 0 && (
          <div className="mb-6">
            <p className="text-xs font-semibold tracking-wide text-muted uppercase">How some were found</p>
            <ul className="mt-2 divide-y divide-line">
              {examples.map((e) => (
                <li key={e.masked} className="flex items-baseline justify-between gap-4 py-2 text-[13px]">
                  <span className="font-mono text-[12px] text-slate-700">{e.masked}</span>
                  <span className="text-right text-muted">{e.how}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        <p className="mt-auto border-t border-line pt-4 text-[13px] leading-relaxed text-muted">
          {funnel.candidates} candidate addresses generated and ranked. The app shows the best one with its evidence, and you can pick another before sending.
        </p>
      </div>
      <ol className="grid gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-2">
        {funnel.methods.map((m, i) => (
          <li key={m.id} className="bg-white p-5">
            <div className="flex items-baseline justify-between gap-3">
              <span className="flex size-6 items-center justify-center rounded-full bg-brand-50 text-[11px] font-semibold text-brand-700">{i + 1}</span>
              <span className="text-right text-xs text-muted tabular-nums">
                {m.found || m.checked ? (
                  <>
                    <span className="font-semibold text-ink">{m.found}</span>
                    {m.checked ? ` / ${m.checked}` : null} {m.found === 1 && !m.checked ? m.unit.replace(/s$/, "") : m.unit}
                  </>
                ) : (
                  m.unit
                )}
              </span>
            </div>
            <p className="mt-3 font-medium text-ink">{m.label}</p>
            <p className="mt-1 text-[13px] leading-relaxed text-slate-600">{m.detail}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
