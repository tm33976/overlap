import { ArrowUpRight } from "lucide-react";
import type { ReactNode } from "react";
import dbJson from "@/data/db.json";
import { COSTS } from "@/lib/costs";
import { PATTERNS } from "@/lib/email/patterns";
import { SECTORS, type Sector } from "@/lib/normalize";
import type { CandidateStatus, Company, Database, Person } from "@/lib/types";
import { EmailFunnelView, evidenceExamples } from "./email-funnel";

const db = dbJson as unknown as Database;

const STATUS: Record<CandidateStatus, { label: string; cls: string }> = {
  verified: { label: "Verified", cls: "bg-emerald-50 text-emerald-800 ring-emerald-200" },
  published: { label: "Published", cls: "bg-brand-50 text-brand-800 ring-brand-200" },
  likely: { label: "Likely", cls: "bg-amber-50 text-amber-800 ring-amber-200" },
  guess: { label: "Pattern guess", cls: "bg-slate-100 text-slate-700 ring-slate-200" },
  risky: { label: "Risky", cls: "bg-rose-50 text-rose-700 ring-rose-200" },
  invalid: { label: "Invalid", cls: "bg-rose-50 text-rose-700 ring-rose-200" },
};

function Src({ href }: { href?: string | null }) {
  if (!href) return null;
  let host = href;
  try {
    host = new URL(href).hostname.replace(/^www\./, "");
  } catch {
    // keep raw
  }
  return (
    <a href={href} target="_blank" rel="noreferrer" className="text-[11px] text-slate-400 underline decoration-slate-300 underline-offset-2 hover:text-brand-700">
      {host}
    </a>
  );
}

function H2({ eyebrow, children }: { eyebrow: string; children: ReactNode }) {
  return (
    <div>
      <p className="eyebrow flex items-center gap-3 text-brand-700">
        <span className="h-px w-8 bg-brand-600/50" />
        {eyebrow}
      </p>
      <h2 className="mt-3 font-display text-[36px] leading-[1.05] tracking-[-0.01em] text-ink md:text-[44px]">{children}</h2>
    </div>
  );
}

function Founder({ p }: { p: Person }) {
  const best = p.email.best;
  return (
    <tr className="border-t border-line align-top">
      <td className="py-3 pr-3">
        <p className="font-medium text-ink">{p.name}</p>
        <p className="text-xs text-muted">{p.role}</p>
        {p.status !== "current" && (
          <span className="mt-1 inline-block rounded bg-amber-50 px-1.5 py-0.5 text-[11px] text-amber-800">{p.status === "former" ? "No longer at company" : "Current role unconfirmed"}</span>
        )}
      </td>
      <td className="py-3 pr-3 text-xs text-slate-600">
        {p.education.map((e) => (
          <p key={e.school + e.degree}>
            {e.school}
            {e.degree ? `, ${e.degree}` : ""} <Src href={e.source} />
          </p>
        ))}
        {!p.education.length && <span className="text-muted">–</span>}
      </td>
      <td className="py-3 pr-3 text-xs text-slate-600">
        {p.experience.map((x) => (
          <p key={x.company + x.role}>
            {x.company}
            {x.role ? `, ${x.role}` : ""} <Src href={x.source} />
          </p>
        ))}
        {!p.experience.length && <span className="text-muted">–</span>}
      </td>
      <td className="py-3 text-xs">
        {best ? (
          <>
            <p className="font-mono text-slate-700">{best.address}</p>
            <span className="mt-1 flex flex-wrap items-center gap-1.5">
              <span className={`inline-block rounded px-1.5 py-0.5 text-[11px] font-medium ring-1 ring-inset ${STATUS[best.status].cls}`}>
                {STATUS[best.status].label} · {Math.round(best.confidence * 100)}%
              </span>
              {best.source && <Src href={best.source} />}
            </span>
            <p className="mt-1 max-w-[260px] text-[11px] leading-snug text-muted">{best.why}</p>
          </>
        ) : (
          "–"
        )}
      </td>
    </tr>
  );
}

function CompanyRow({ c, people }: { c: Company; people: Person[] }) {
  const pattern = c.emailIntel.pattern ? PATTERNS.find((p) => p.id === c.emailIntel.pattern)?.label : null;
  const basis = c.emailIntel.patternBasis === "published" ? `confirmed by ${c.emailIntel.patternSupport}` : c.emailIntel.patternBasis === "named" ? "seen on site" : "inferred";
  return (
    <details className="group border-b border-line bg-white last:border-b-0 open:bg-canvas/40">
      <summary className="grid cursor-pointer list-none grid-cols-[1.4fr_0.7fr_1fr_1.1fr] items-center gap-3 px-5 py-3.5 text-sm transition-colors hover:bg-canvas/60 max-md:grid-cols-2 [&::-webkit-details-marker]:hidden">
        <span>
          <span className="font-display text-[21px] leading-none text-ink">{c.name}</span>
          {!c.recommendable && <span className="ml-2 rounded bg-amber-50 px-1.5 py-0.5 align-middle text-[11px] text-amber-800">Excluded</span>}
          <span className="mt-1 block text-xs text-muted">
            {c.hq} · founded {c.founded ?? "?"}
          </span>
        </span>
        <span className="text-[13px] text-slate-600">{people.length} founders</span>
        <span className="text-[13px] text-slate-600 max-md:hidden">{c.emailIntel.provider}</span>
        <span className="font-mono text-[12px] text-slate-600 max-md:hidden">{pattern ? `${pattern}@ · ${basis}` : "format unknown"}</span>
      </summary>
      <div className="space-y-4 px-5 pt-1 pb-6">
        <p className="max-w-3xl text-sm text-slate-700">{c.oneLiner}</p>
        {c.excludedReason && <p className="rounded-lg bg-amber-50 px-3 py-2 text-[13px] text-amber-900">Not recommended: {c.excludedReason}</p>}
        <div className="grid gap-5 text-[13px] md:grid-cols-3">
          <div>
            <p className="eyebrow text-muted">Why it made my list</p>
            <ul className="mt-2 list-disc space-y-0.5 pl-4 text-slate-600">
              {c.fit.reasons.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </div>
          <div>
            <p className="eyebrow text-muted">Mail · {c.emailIntel.domain}</p>
            <p className="mt-2 text-slate-600">
              {c.emailIntel.provider} · MX {c.emailIntel.mx[0] ?? "none"}
              <br />
              SPF {c.emailIntel.spf ? "yes" : "no"} · DMARC {c.emailIntel.dmarc ?? "none"}
              <br />
              {c.emailIntel.pagesChecked} public pages checked{c.emailIntel.obfuscatedPages ? `, ${c.emailIntel.obfuscatedPages} with hidden addresses (skipped)` : ""}
            </p>
            {c.emailIntel.altDomains && (
              <p className="mt-1.5 text-slate-600">
                Also uses <span className="font-mono text-[12px]">{c.emailIntel.altDomains.domains.join(", ")}</span>: {c.emailIntel.altDomains.why}
              </p>
            )}
            {(c.emailIntel.formatSources?.length ?? 0) > 0 ? (
              <p className="mt-1.5 text-slate-600">
                Format from:{" "}
                {c.emailIntel.formatSources!.map((s, i) => (
                  <span key={i}>
                    {i > 0 && ", "}
                    {s.url ? (
                      <a href={s.url} target="_blank" rel="noreferrer" className="underline decoration-slate-300 underline-offset-2 hover:text-brand-700">
                        {s.label.length > 48 ? s.label.split(",")[0].slice(0, 48) + "…" : s.label}
                      </a>
                    ) : (
                      s.label
                    )}
                  </span>
                ))}
              </p>
            ) : (
              c.emailIntel.evidence.length > 0 && (
                <p className="mt-1.5 text-slate-600">
                  Format evidence: {c.emailIntel.evidence.map((e) => e.masked).join(", ")} <Src href={c.emailIntel.evidence[0].page} />
                </p>
              )
            )}
          </div>
          <div>
            <p className="eyebrow text-muted">Engineering footprint</p>
            {c.github ? (
              <p className="mt-2 text-slate-600">
                <a href={c.github.url} className="text-brand-700 hover:underline" target="_blank" rel="noreferrer">
                  github.com/{c.github.org}
                </a>{" "}
                ({c.github.verifiedBy === "manual" ? "checked by hand" : "org website matches"})<br />
                {c.github.activeRepos} active repos · {c.github.totalStars.toLocaleString("en-IN")} stars
                <br />
                {c.github.languages.join(", ")}
              </p>
            ) : (
              <p className="mt-2 text-muted">No verified public GitHub org.</p>
            )}
          </div>
        </div>
        <div className="overflow-x-auto rounded-xl border border-line bg-white px-4">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="font-mono text-[10px] tracking-wider text-slate-500 uppercase">
              <tr>
                <th className="py-2.5 font-medium">Founder</th>
                <th className="py-2.5 font-medium">Education</th>
                <th className="py-2.5 font-medium">Before this</th>
                <th className="py-2.5 font-medium">Best address</th>
              </tr>
            </thead>
            <tbody>
              {people.map((p) => (
                <Founder key={p.id} p={p} />
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-muted">
          Company sources:{" "}
          {c.sources.map((s, i) => (
            <span key={s.url}>
              {i > 0 && " · "}
              <Src href={s.url} />
            </span>
          ))}
        </p>
      </div>
    </details>
  );
}

export function databaseSummary(): string {
  const s = db.stats;
  return `${s.companies} Indian startups I would want to work at as an engineer, ${s.people} founders, ${s.facts} facts from ${s.sources} distinct sources. Built for the Proofr assignment from public, primary sources. Generated ${new Date(db.generatedAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}.`;
}

export function DatabaseView() {
  const bySector = new Map<Sector, Company[]>();
  for (const c of db.companies) bySector.set(c.sector, [...(bySector.get(c.sector) ?? []), c]);
  const peopleOf = (id: string) => db.people.filter((p) => p.companyId === id);
  const s = db.stats;
  const funnel = s.email;
  const method = (id: string) => funnel?.methods.find((m) => m.id === id);

  return (
    <>
      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line md:grid-cols-6">
        {[
          [s.recommendable, "recommendable startups"],
          [s.currentFounders, "founders still in role"],
          [s.withEducation, "with education"],
          [s.withExperience, "with past roles"],
          [s.githubOrgs, "GitHub orgs verified"],
          [funnel ? funnel.best.verified + funnel.best.published : s.patternsFound, funnel ? "confirmed addresses" : "email formats known"],
        ].map(([n, l]) => (
          <div key={l} className="flex flex-col-reverse gap-1 bg-white p-5">
            <dt className="text-xs text-muted">{l}</dt>
            <dd className="font-display text-[40px] leading-none text-ink tabular-nums">{n}</dd>
          </div>
        ))}
      </dl>

      {funnel && (
        <section className="grain mt-14 overflow-hidden rounded-3xl bg-night-950 p-6 text-cream md:p-10">
          <p className="eyebrow flex items-center gap-3 text-brand-300">
            <span className="h-px w-8 bg-brand-400/60" />
            Founder emails
          </p>
          <h2 className="mt-3 max-w-2xl font-display text-[36px] leading-[1.05] md:text-[44px]">
            Where every address <em className="saffron-text pr-1">comes from.</em>
          </h2>
          <EmailFunnelView funnel={funnel} examples={evidenceExamples(db)} className="mt-8" />
        </section>
      )}

      <section className="mt-16 grid gap-12 lg:grid-cols-2">
        <div>
          <H2 eyebrow="Data sourcing">How it was sourced</H2>
          <ol className="mt-6 space-y-4 text-[15px] leading-relaxed text-slate-600">
            {[
              "Long-list of 143 product-led Indian startups across AI, developer tools, fintech, consumer, edtech, deeptech, climate and health.",
              "Tried open data first. Wikidata lists founders for only 7 of the 143, and English Wikipedia no longer has articles for many (Razorpay, Upstox, Practo), so open data alone could not work.",
              "Shortlisted 46: product and engineering led, still private and independent, India-founded or run, founders still involved.",
              "Researched each company and founder from primary sources: company sites and newsrooms, filings, YC pages, founders' own sites, podcasts, reputable press. Every fact keeps its URL. LinkedIn was not scraped.",
              "Added a public engineering footprint from the GitHub API, accepted only when the org's website matches the company.",
              "Hand-reviewed status changes (IPOs, acquisitions, founders leaving). CRED and Setu stay visible but are not recommended.",
            ].map((t, i) => (
              <li key={i} className="flex gap-4">
                <span className="mt-1 font-mono text-[11px] text-brand-700">{String(i + 1).padStart(2, "0")}</span>
                <span>{t}</span>
              </li>
            ))}
          </ol>
        </div>
        <div>
          <H2 eyebrow="Email finding">How founder emails were found</H2>
          <ol className="mt-6 space-y-4 text-[15px] leading-relaxed text-slate-600">
            {[
              `DNS for every mail domain: ${Object.entries(s.providers)
                .map(([k, v]) => `${v} ${k}`)
                .join(", ")}. All ${s.domainsAcceptingMail} accept mail.`,
              "Checked about 400 public pages on company sites (contact, privacy, grievance-officer notices, security.txt), obeying robots.txt. A named address reveals the format. Addresses a site deliberately hides were skipped.",
              `Searched the open web for each founder's exact candidate addresses: ${method("web")?.checked ?? 0} founders, ${method("web")?.found ?? 0} with an address printed in a talk, paper, filing, app listing or their own blog. A script re-fetched every page and kept an address only if it appears exactly on a page that names the founder.`,
              `Looked for addresses companies publish in their own DNS (DMARC, TLS-RPT, SOA) and checked founders' personal sites.`,
              `Asked Gravatar and keys.openpgp.org about the top candidates. Both only list addresses their owners verified, so a hit confirms the mailbox: ${method("gravatar")?.found ?? 0} of ${method("gravatar")?.checked ?? 0} Gravatar lookups matched.`,
              `Learned each domain's format from every confirmed address (a founder's own counts double), then ranked the rest with priors calibrated on what was observed: {first}@ ${Math.round(db.emailStats.priors.first * 100)}%, {first}.{last}@ ${Math.round(db.emailStats.priors["first.last"] * 100)}%.`,
              funnel?.smtp.ran
                ? `SMTP mailbox check (no email sent) on ${funnel.smtp.checked} addresses: ${funnel.smtp.accepted} accepted, ${funnel.smtp.rejected} rejected, ${funnel.smtp.catchAllDomains} catch-all domains.`
                : "SMTP mailbox check (no email sent) is scripted, but needs outbound port 25, which home ISPs and Vercel block; it runs from a small VPS.",
            ].map((t, i) => (
              <li key={i} className="flex gap-4">
                <span className="mt-1 font-mono text-[11px] text-brand-700">{String(i + 1).padStart(2, "0")}</span>
                <span>{t}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mt-16">
        <H2 eyebrow="Costs">Cost per 1,000 founders</H2>
        <div className="mt-6 overflow-x-auto rounded-2xl border border-line bg-white">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="border-b border-line font-mono text-[10px] tracking-wider text-slate-500 uppercase">
              <tr>
                <th className="px-6 py-3 font-medium">Approach</th>
                <th className="py-3 font-medium">Per 1,000</th>
                <th className="py-3 pr-6 font-medium">Notes</th>
              </tr>
            </thead>
            <tbody>
              {COSTS.map((r) => (
                <tr key={r.approach} className="border-t border-line align-top first:border-t-0">
                  <td className="px-6 py-4 font-medium text-ink">{r.approach}</td>
                  <td className="py-4 pr-4 font-display text-[22px] leading-none whitespace-nowrap text-ink">{r.perThousand}</td>
                  <td className="py-4 pr-6 text-[13px] leading-relaxed text-slate-600">{r.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-16">
        <H2 eyebrow="Records">Every company and founder</H2>
        <nav className="mt-6 flex flex-wrap gap-2" aria-label="Sectors">
          {[...bySector.keys()].map((sec) => (
            <a key={sec} href={`#${sec}`} className="rounded-full border border-line bg-white px-3.5 py-1.5 text-[13px] text-slate-700 transition-colors hover:border-brand-300 hover:text-ink">
              {SECTORS[sec]} <span className="font-mono text-[11px] text-muted">{bySector.get(sec)!.length}</span>
            </a>
          ))}
        </nav>
        {[...bySector.entries()].map(([sec, list]) => (
          <div key={sec} id={sec} className="mt-8 scroll-mt-24">
            <h3 className="eyebrow mb-3 text-slate-500">{SECTORS[sec]}</h3>
            <div className="overflow-hidden rounded-2xl border border-line">
              {list.map((c) => (
                <CompanyRow key={c.id} c={c} people={peopleOf(c.id)} />
              ))}
            </div>
          </div>
        ))}
      </section>

      <p className="mt-12 rounded-2xl border border-line bg-white p-6 text-[13px] leading-relaxed text-slate-600">
        <b className="text-ink">Privacy.</b> Founder details are business information from public sources, kept with their source links. Addresses marked &ldquo;Pattern guess&rdquo; or &ldquo;Likely&rdquo; are unconfirmed. No founder has been emailed: during the assignment the app cannot send to anyone but the user. To correct or remove a record, email{" "}
        <a href="mailto:tm3390782@gmail.com" className="inline-flex items-center gap-0.5 text-brand-700 underline">
          tm3390782@gmail.com <ArrowUpRight className="size-3" />
        </a>
        .
      </p>
    </>
  );
}
