import dbJson from "@/data/db.json";
import { COSTS } from "@/lib/costs";
import { PATTERNS } from "@/lib/email/patterns";
import { SECTORS, type Sector } from "@/lib/normalize";
import type { CandidateStatus, Company, Database, Person } from "@/lib/types";
import { EmailFunnelView, evidenceExamples } from "./email-funnel";

const db = dbJson as unknown as Database;

const STATUS: Record<CandidateStatus, { label: string; cls: string }> = {
  verified: { label: "Verified", cls: "bg-emerald-50 text-emerald-700" },
  published: { label: "Published", cls: "bg-brand-50 text-brand-700" },
  likely: { label: "Likely", cls: "bg-amber-50 text-amber-800" },
  guess: { label: "Pattern guess", cls: "bg-slate-100 text-slate-700" },
  risky: { label: "Risky", cls: "bg-violet-50 text-violet-700" },
  invalid: { label: "Invalid", cls: "bg-rose-50 text-rose-700" },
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
    <a href={href} target="_blank" rel="noreferrer" className="text-[11px] text-slate-400 underline decoration-slate-300 hover:text-brand-600">
      {host}
    </a>
  );
}

function Founder({ p }: { p: Person }) {
  const best = p.email.best;
  return (
    <tr className="border-t border-line align-top">
      <td className="py-2.5 pr-3">
        <p className="font-medium text-ink">{p.name}</p>
        <p className="text-xs text-muted">{p.role}</p>
        {p.status !== "current" && (
          <span className="mt-1 inline-block rounded bg-amber-50 px-1.5 py-0.5 text-[11px] text-amber-800">{p.status === "former" ? "No longer at company" : "Current role unconfirmed"}</span>
        )}
      </td>
      <td className="py-2.5 pr-3 text-xs text-slate-600">
        {p.education.map((e) => (
          <p key={e.school + e.degree}>
            {e.school}
            {e.degree ? `, ${e.degree}` : ""} <Src href={e.source} />
          </p>
        ))}
        {!p.education.length && <span className="text-muted">–</span>}
      </td>
      <td className="py-2.5 pr-3 text-xs text-slate-600">
        {p.experience.map((x) => (
          <p key={x.company + x.role}>
            {x.company}
            {x.role ? `, ${x.role}` : ""} <Src href={x.source} />
          </p>
        ))}
        {!p.experience.length && <span className="text-muted">–</span>}
      </td>
      <td className="py-2.5 text-xs">
        {best ? (
          <>
            <p className="font-mono text-slate-700">{best.address}</p>
            <span className="mt-1 flex flex-wrap items-center gap-1.5">
              <span className={`inline-block rounded px-1.5 py-0.5 text-[11px] font-medium ${STATUS[best.status].cls}`}>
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
    <details className="group border-b border-line bg-white open:bg-slate-50/40">
      <summary className="grid cursor-pointer list-none grid-cols-[1.4fr_1fr_1fr_1fr] items-center gap-3 px-5 py-3 text-sm hover:bg-slate-50 max-md:grid-cols-2">
        <span>
          <span className="font-medium text-ink">{c.name}</span>
          {!c.recommendable && <span className="ml-2 rounded bg-amber-50 px-1.5 py-0.5 text-[11px] text-amber-800">Excluded</span>}
          <span className="block text-xs text-muted">
            {c.hq} · founded {c.founded ?? "?"}
          </span>
        </span>
        <span className="text-[13px] text-slate-600">{people.length} founders</span>
        <span className="text-[13px] text-slate-600 max-md:hidden">{c.emailIntel.provider}</span>
        <span className="text-[13px] text-slate-600 max-md:hidden">{pattern ? `${pattern} (${basis})` : "format unknown"}</span>
      </summary>
      <div className="space-y-4 px-5 pt-1 pb-5">
        <p className="text-sm text-slate-700">{c.oneLiner}</p>
        {c.excludedReason && <p className="rounded-lg bg-amber-50 px-3 py-2 text-[13px] text-amber-900">Not recommended: {c.excludedReason}</p>}
        <div className="grid gap-4 text-[13px] md:grid-cols-3">
          <div>
            <p className="font-medium text-ink">Why it made my list</p>
            <ul className="mt-1 list-disc pl-4 text-slate-600">
              {c.fit.reasons.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </div>
          <div>
            <p className="font-medium text-ink">Mail domain: {c.emailIntel.domain}</p>
            <p className="mt-1 text-slate-600">
              {c.emailIntel.provider} · MX {c.emailIntel.mx[0] ?? "none"}
              <br />
              SPF {c.emailIntel.spf ? "yes" : "no"} · DMARC {c.emailIntel.dmarc ?? "none"}
              <br />
              {c.emailIntel.pagesChecked} public pages checked{c.emailIntel.obfuscatedPages ? `, ${c.emailIntel.obfuscatedPages} with hidden addresses (skipped)` : ""}
            </p>
            {c.emailIntel.altDomains && (
              <p className="mt-1 text-slate-600">
                Also uses <span className="font-mono text-[12px]">{c.emailIntel.altDomains.domains.join(", ")}</span>: {c.emailIntel.altDomains.why}
              </p>
            )}
            {(c.emailIntel.formatSources?.length ?? 0) > 0 ? (
              <p className="mt-1 text-slate-600">
                Format from:{" "}
                {c.emailIntel.formatSources!.map((s, i) => (
                  <span key={i}>
                    {i > 0 && ", "}
                    {s.url ? (
                      <a href={s.url} target="_blank" rel="noreferrer" className="underline decoration-slate-300 hover:text-brand-600">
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
                <p className="mt-1 text-slate-600">
                  Format evidence: {c.emailIntel.evidence.map((e) => e.masked).join(", ")} <Src href={c.emailIntel.evidence[0].page} />
                </p>
              )
            )}
          </div>
          <div>
            <p className="font-medium text-ink">Engineering footprint</p>
            {c.github ? (
              <p className="mt-1 text-slate-600">
                <a href={c.github.url} className="text-brand-700 hover:underline" target="_blank" rel="noreferrer">
                  github.com/{c.github.org}
                </a>{" "}
                ({c.github.verifiedBy === "manual" ? "checked by hand" : "org website matches"})<br />
                {c.github.activeRepos} active repos · {c.github.totalStars.toLocaleString("en-IN")} stars
                <br />
                {c.github.languages.join(", ")}
                {(c.github.starterIssues?.length ?? 0) > 0 && (
                  <>
                    <br />
                    <span className="font-medium text-ink">{c.github.starterIssues!.length} open starter issues</span>, e.g.{" "}
                    <a href={c.github.starterIssues![0].url} target="_blank" rel="noreferrer" className="underline decoration-slate-300 hover:text-brand-600">
                      {c.github.starterIssues![0].repo}#{c.github.starterIssues![0].number}
                    </a>
                  </>
                )}
              </p>
            ) : (
              <p className="mt-1 text-muted">No verified public GitHub org.</p>
            )}
          </div>
        </div>
        <div className="overflow-x-auto rounded-lg border border-line bg-white px-3">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="text-xs text-slate-500">
              <tr>
                <th className="py-2 font-medium">Founder</th>
                <th className="py-2 font-medium">Education</th>
                <th className="py-2 font-medium">Before this</th>
                <th className="py-2 font-medium">Best address</th>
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
  return `${s.companies} Indian startups I would want to work at as an engineer, ${s.people} founders, ${s.facts} facts from ${s.sources} distinct sources. Built for the Proofr assignment from public, primary sources. Generated ${new Date(db.generatedAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" })}.`;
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
      <div className="grid grid-cols-2 gap-3 md:grid-cols-6">
        {[
          [s.recommendable, "recommendable startups"],
          [s.currentFounders, "founders still in role"],
          [s.withEducation, "with education"],
          [s.withExperience, "with past roles"],
          [s.githubOrgs, "GitHub orgs verified"],
          [funnel ? funnel.best.verified + funnel.best.published : s.patternsFound, funnel ? "confirmed addresses" : "email formats known"],
        ].map(([n, l]) => (
          <div key={l} className="card p-4">
            <p className="text-2xl font-semibold text-ink tabular-nums">{n}</p>
            <p className="text-xs text-muted">{l}</p>
          </div>
        ))}
      </div>

      {funnel && (
        <section className="mt-12">
          <h2 className="text-lg font-semibold text-ink">Where every founder address comes from</h2>
          <p className="mt-1 max-w-3xl text-sm text-slate-600">The best address for each founder still in role, by the strongest evidence behind it, and what each discovery method contributed.</p>
          <EmailFunnelView funnel={funnel} examples={evidenceExamples(db)} className="mt-5" />
        </section>
      )}

      <section className="mt-12 grid gap-6 lg:grid-cols-2">
        <div className="card p-6">
          <h2 className="text-lg font-semibold text-ink">How it was sourced</h2>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-slate-600">
            <li>Long-list of 143 product-led Indian startups across AI, developer tools, fintech, consumer, edtech, deeptech, climate and health.</li>
            <li>Tried open data first. Wikidata lists founders for only 7 of the 143, and English Wikipedia no longer has articles for many (Razorpay, Upstox, Practo), so open data alone could not work.</li>
            <li>Shortlisted 46: product and engineering led, still private and independent, India-founded or run, founders still involved.</li>
            <li>Researched each company and founder from primary sources: company sites and newsrooms, filings, YC pages, founders&apos; own sites, podcasts, reputable press. Every fact keeps its URL. LinkedIn was not scraped.</li>
            <li>Added a public engineering footprint from the GitHub API, accepted only when the org&apos;s website matches the company.</li>
            <li>Hand-reviewed status changes (IPOs, acquisitions, founders leaving). CRED and Setu stay visible but are not recommended.</li>
          </ol>
        </div>
        <div className="card p-6">
          <h2 className="text-lg font-semibold text-ink">How founder emails were found</h2>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-slate-600">
            <li>
              DNS for every mail domain:{" "}
              {Object.entries(s.providers)
                .map(([k, v]) => `${v} ${k}`)
                .join(", ")}
              . All {s.domainsAcceptingMail} accept mail.
            </li>
            <li>Checked about 400 public pages on company sites (contact, privacy, grievance-officer notices, security.txt), obeying robots.txt. A named address reveals the format. Addresses a site deliberately hides were skipped.</li>
            <li>
              Searched the open web for each founder&apos;s exact candidate addresses: {method("web")?.checked ?? 0} founders, {method("web")?.found ?? 0} with an address printed in a talk, paper, filing, app listing or their own blog. A script re-fetched every page and kept an address only if it appears exactly on a page that names the founder.
            </li>
            <li>Looked for addresses companies publish in their own DNS (DMARC, TLS-RPT, SOA) and checked founders&apos; personal sites.</li>
            <li>
              Asked Gravatar and keys.openpgp.org about the top candidates. Both only list addresses their owners verified, so a hit confirms the mailbox: {method("gravatar")?.found ?? 0} of {method("gravatar")?.checked ?? 0} Gravatar lookups matched.
            </li>
            <li>
              Learned each domain&apos;s format from every confirmed address (a founder&apos;s own counts double), then ranked the rest with priors calibrated on what was observed: {"{first}@"} {Math.round(db.emailStats.priors.first * 100)}%, {"{first}.{last}@"} {Math.round(db.emailStats.priors["first.last"] * 100)}%.
            </li>
            <li>
              {funnel?.smtp.ran
                ? `SMTP mailbox check (no email sent) on ${funnel.smtp.checked} addresses: ${funnel.smtp.accepted} accepted, ${funnel.smtp.rejected} rejected, ${funnel.smtp.catchAllDomains} catch-all domains.`
                : "SMTP mailbox check (no email sent) is scripted, but needs outbound port 25, which home ISPs and Vercel block; it runs from a small VPS."}
            </li>
          </ol>
        </div>
      </section>

      <section className="card mt-6 overflow-hidden">
        <h2 className="px-6 pt-5 text-lg font-semibold text-ink">Cost per 1,000 founders</h2>
        <div className="overflow-x-auto">
          <table className="mt-3 w-full min-w-[640px] text-left text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="px-6 py-2 font-medium">Approach</th>
                <th className="py-2 font-medium">Per 1,000</th>
                <th className="py-2 pr-6 font-medium">Notes</th>
              </tr>
            </thead>
            <tbody>
              {COSTS.map((r) => (
                <tr key={r.approach} className="border-t border-line align-top">
                  <td className="px-6 py-3 font-medium text-ink">{r.approach}</td>
                  <td className="py-3 pr-4 font-semibold whitespace-nowrap text-ink">{r.perThousand}</td>
                  <td className="py-3 pr-6 text-[13px] text-slate-600">{r.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-12">
        <h2 className="text-lg font-semibold text-ink">Every company and founder</h2>
        <nav className="mt-3 flex flex-wrap gap-2" aria-label="Sectors">
          {[...bySector.keys()].map((sec) => (
            <a key={sec} href={`#${sec}`} className="rounded-full border border-line bg-white px-3 py-1 text-[13px] text-slate-700 hover:border-slate-300">
              {SECTORS[sec]} · {bySector.get(sec)!.length}
            </a>
          ))}
        </nav>
        {[...bySector.entries()].map(([sec, list]) => (
          <div key={sec} id={sec} className="mt-6 scroll-mt-6">
            <h3 className="mb-2 text-[13px] font-semibold tracking-wide text-slate-500 uppercase">{SECTORS[sec]}</h3>
            <div className="card overflow-hidden">
              {list.map((c) => (
                <CompanyRow key={c.id} c={c} people={peopleOf(c.id)} />
              ))}
            </div>
          </div>
        ))}
      </section>

      <p className="mt-10 rounded-xl border border-line bg-white p-5 text-[13px] leading-relaxed text-slate-600">
        <b className="text-ink">Privacy.</b> Founder details are business information from public sources, kept with their source links. Addresses marked &ldquo;Pattern guess&rdquo; or &ldquo;Likely&rdquo; are unconfirmed. No founder has been emailed: during the assignment the app cannot send to anyone but the user. To correct or remove a record, email{" "}
        <a href="mailto:tm3390782@gmail.com" className="text-brand-700 underline">
          tm3390782@gmail.com
        </a>
        .
      </p>
    </>
  );
}
