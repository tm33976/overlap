import { ArrowRight, ArrowUpRight, BadgeCheck, BellRing, Cpu, Database as DatabaseIcon, Hammer, KanbanSquare, Lock, Mail, ShieldCheck, Upload, Users, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { EmailFunnelView, evidenceExamples } from "@/components/email-funnel";
import { Faq, Highlighted, Marquee, SectionHead, Venn, type VennData } from "@/components/landing";
import { METHOD_URL, SiteFooter, SiteHeader } from "@/components/site";
import dbJson from "@/data/db.json";
import { composeEmail } from "@/lib/compose";
import { COSTS } from "@/lib/costs";
import { rankPeople } from "@/lib/match";
import { SECTORS } from "@/lib/normalize";
import { sampleProfile } from "@/lib/sample-profile";
import { rankStarters } from "@/lib/starters";
import type { Database, Reason } from "@/lib/types";

const db = dbJson as unknown as Database;

const cleanOrg = (s: string) => s.replace(/\s*\(.*?\)\s*/g, "").trim();
const city = (place: string | null | undefined) => (place ?? "").split(",")[0].trim();

const SHARED_KINDS = new Set<Reason["kind"]>(["school", "company", "hometown", "stack", "sector", "school-group"]);
function chip(r: Reason) {
  return r.label.replace(/ alum$/, "").replace(/^Both from /, "").replace(/^Both ex-/, "").replace(/^Uses /, "");
}

function landing() {
  const profile = sampleProfile();
  const matches = rankPeople(profile, db);
  const people = new Map(db.people.map((p) => [p.id, p]));
  const companies = new Map(db.companies.map((c) => [c.id, c]));

  const rows = matches.slice(0, 6).map((m) => {
    const p = people.get(m.personId)!;
    return { name: p.name, role: p.role, company: companies.get(p.companyId)!.name, connection: m.connection, score: m.score };
  });

  const top = matches.find((m) => m.reasons.some((r) => r.kind === "hometown")) ?? matches[0];
  const person = people.get(top.personId)!;
  const company = companies.get(person.companyId)!;
  const sharedReasons = top.reasons.filter((r) => SHARED_KINDS.has(r.kind)).sort((a, b) => b.weight - a.weight);
  const shared = sharedReasons.slice(0, 4).map(chip);
  // Widest label goes in the middle of the lens, where there is most room.
  const lens = [...shared].sort((a, b) => a.length - b.length);
  const ordered = [lens[1], lens[3], lens[2], lens[0]].filter(Boolean);
  const sharedText = shared.join(" ");
  const venn: VennData = {
    you: {
      title: profile.name.split(" ")[0],
      subtitle: "You · sample CV",
      items: [...profile.experience.map((e) => cleanOrg(e.company)), ...profile.skills].filter((t) => !sharedText.includes(t)).slice(0, 3),
    },
    them: {
      title: person.name,
      subtitle: `${person.role.replace(/^Co-founder & /, "")} · ${company.name}`,
      items: [...person.experience.map((e) => e.company), company.name].filter((t) => !sharedText.includes(t)).slice(0, 3),
    },
    shared: ordered,
    score: top.score,
  };

  const email = composeEmail({ profile, person, company, match: top, tone: "warm", length: "short", variant: 0 }, 2026);
  const terms = [
    ...profile.education.map((e) => e.school),
    ...profile.experience.map((e) => cleanOrg(e.company)),
    city(profile.hometown),
    ...person.education.map((e) => e.school),
    ...person.experience.map((e) => e.company),
    city(person.hometown?.place),
    company.name,
    ...sharedReasons.filter((r) => r.kind === "stack").flatMap((r) => chip(r).split(" + ")),
  ].filter(Boolean);

  const starterMatch = matches.find((m) => companies.get(people.get(m.personId)!.companyId)?.github?.starterIssues?.length);
  const starterCompany = starterMatch ? companies.get(people.get(starterMatch.personId)!.companyId)! : null;
  const starters = starterCompany ? { company: starterCompany, issues: rankStarters(profile, starterCompany).slice(0, 3) } : null;

  return { profile, rows, total: matches.length, venn, email, person, company, terms, starters };
}

const FAQ = [
  ["Will founders get emails from this?", "No. During the assignment every send goes to your own inbox, or to a test inbox that never delivers. The app has no way to reach a founder."],
  [
    "Where does the founder data come from?",
    "Company sites, official newsrooms and filings, Y Combinator pages, founders' own sites, podcasts and reputable Indian business press. Every school, past role and fact links to its source. LinkedIn was not scraped, and no site's terms or robots.txt were ignored.",
  ],
  [
    "How are founder emails found if they aren't published?",
    "Layer by layer. DNS shows who hosts the mail. Addresses a company publishes reveal its format. Founders' own sites, talks and DNS records sometimes print the address outright. Exact-match web searches, Gravatar and the OpenPGP keyserver independently confirm specific mailboxes, and an SMTP check asks the server directly where port 25 is open. Each address carries the evidence behind it.",
  ],
  ["Is my CV stored anywhere?", "No. It is read in your browser and kept in this browser's storage. There is no account and no server database."],
  ["Does it use AI?", "Optionally, and only open-source models: Qwen2.5 or Phi-4-mini running on your own GPU in the browser, or any model served by Ollama on your machine. The default writer is rule-based and needs no model at all."],
] as const;

export default function Home() {
  const { profile, rows, total, venn, email, person, company, terms, starters } = landing();
  const funnel = db.stats.email;
  const sectors = Object.entries(db.companies.reduce<Record<string, number>>((acc, c) => ((acc[c.sector] = (acc[c.sector] ?? 0) + 1), acc), {})).sort((a, b) => b[1] - a[1]);
  const names = db.companies
    .filter((c) => c.recommendable)
    .map((c) => c.name)
    .sort((a, b) => a.localeCompare(b));

  return (
    <div className="bg-white">
      <div className="sky relative overflow-hidden pb-20">
        <SiteHeader />
        <section className="relative mx-auto max-w-4xl px-5 pt-12 text-center md:pt-20">
          <h1 className="font-display text-[44px] leading-[1.05] tracking-tight text-balance text-white md:text-7xl">Write to founders about what you share.</h1>
          <p className="mx-auto mt-6 max-w-2xl text-[17px] leading-relaxed text-white/90">
            <b className="font-semibold text-white">Overlap</b> reads your CV, ranks {db.stats.currentFounders} founders of {db.stats.recommendable} Indian startups by what you genuinely have in common, and drafts a short email in which every claim traces back to a source.
          </p>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <Link href="/app" className="inline-flex h-12 items-center gap-2 rounded-xl bg-brand-600 px-6 text-[15px] font-medium text-white shadow-[0_8px_24px_rgb(24_53_196_/_0.45)] hover:bg-brand-700">
              Try it with your CV <ArrowRight className="size-4" />
            </Link>
            <Link href="/app/data" className="inline-flex h-12 items-center gap-2 rounded-xl bg-white/90 px-6 text-[15px] font-medium text-brand-800 hover:bg-white">
              See the database
            </Link>
          </div>
          <p className="mt-5 inline-flex items-center gap-1.5 text-[13px] text-white/85">
            <Lock className="size-3.5" /> Free, no sign-up, no API keys. Your CV never leaves your browser.
          </p>
        </section>

        <div className="relative mx-auto mt-16 max-w-5xl px-5">
          <div className="overflow-hidden rounded-2xl border border-white/60 bg-white shadow-[0_30px_80px_-20px_rgb(15_23_42_/_0.35)]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3">
              <div>
                <p className="text-sm font-semibold text-ink">
                  What {profile.name.split(" ")[0]} shares with {person.name}
                </p>
                <p className="text-xs text-muted">Sample CV: IIT Bombay, ex-Microsoft intern, from Jaipur · {total} founders ranked</p>
              </div>
              <span className="rounded-lg bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-700">Live output of the real engine</span>
            </div>
            <div className="grid items-center md:grid-cols-[1.05fr_1fr]">
              <div className="p-6 md:p-8">
                <Venn {...venn} />
              </div>
              <div className="overflow-x-auto border-line max-md:border-t md:border-l">
                <table className="w-full text-left text-[13px]">
                  <thead className="bg-slate-50 text-xs text-slate-500">
                    <tr>
                      <th className="px-5 py-2 font-medium">Rank</th>
                      <th className="py-2 font-medium">Person</th>
                      <th className="py-2 pr-5 font-medium">Match</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r, i) => (
                      <tr key={r.name} className="border-t border-line">
                        <td className="px-5 py-2.5 text-muted">{i + 1}</td>
                        <td className="py-2.5">
                          <span className="font-medium text-brand-700">{r.name}</span>
                          <span className="block text-xs text-muted">
                            {r.company} · {r.connection}
                          </span>
                        </td>
                        <td className="py-2.5 pr-5">
                          <span className="inline-flex items-center gap-2">
                            <span className="h-1.5 w-12 overflow-hidden rounded-full bg-slate-100">
                              <span className="block h-full rounded-full bg-brand-500" style={{ width: `${r.score}%` }} />
                            </span>
                            <span className="text-xs text-slate-600 tabular-nums">{r.score}</span>
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>

      <section className="mx-auto max-w-5xl px-5">
        <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[
            [db.stats.recommendable, "Indian startups"],
            [db.stats.currentFounders, "founders, ranked"],
            [db.stats.facts, "sourced facts"],
            ["$0", "to run, no API keys"],
          ].map(([n, label]) => (
            <div key={label} className="card p-5">
              <dd className="text-3xl font-semibold tracking-tight text-ink tabular-nums">{n}</dd>
              <dt className="mt-1 text-[13px] text-muted">{label}</dt>
            </div>
          ))}
        </dl>
      </section>

      <section id="how" className="mx-auto max-w-6xl scroll-mt-6 px-5 py-20 md:px-8">
        <SectionHead align="center" eyebrow="How it works" title="Four screens. One honest email.">
          The same flow as Mapped, rebuilt for engineers who want to work at Indian startups. Here it is running on a sample CV: Aarav, a third-year at IIT Bombay who interned at Microsoft and grew up in Jaipur.
        </SectionHead>

        <div className="mt-12 grid gap-5 md:grid-cols-2">
          <Step n={1} icon={Upload} title="Add your background" body="Upload a CV, answer two questions. Overlap pulls out your school, past companies, skills, projects and hometown, and you correct anything it got wrong.">
            <dl className="divide-y divide-line text-[13px]">
              {[
                ["School", profile.education.map((e) => `${e.school} · ${e.degree} ${e.field}`).join(", ")],
                ["Experience", profile.experience.map((e) => cleanOrg(e.company)).join(" · ")],
                ["Hometown", profile.hometown],
                ["Skills", profile.skills.slice(0, 5).join(", ")],
              ].map(([k, v]) => (
                <div key={k} className="flex gap-4 py-2">
                  <dt className="w-24 shrink-0 text-xs font-medium text-muted">{k}</dt>
                  <dd className="min-w-0 truncate text-slate-700">{v}</dd>
                </div>
              ))}
            </dl>
          </Step>

          <Step n={2} icon={Users} title="Find the right people" body={`All ${total} founders ranked by shared school, employer, hometown, stack and the sectors you care about. Every score comes with its reasons.`}>
            <ul className="space-y-1">
              {rows.slice(0, 4).map((r, i) => (
                <li key={r.name} className="flex items-center gap-3 rounded-lg px-2 py-1.5 text-[13px] odd:bg-white">
                  <span className="w-4 text-xs text-muted">{i + 1}</span>
                  <span className="min-w-0 flex-1 truncate">
                    <span className="font-medium text-ink">{r.name}</span> <span className="text-muted">· {r.company}</span>
                  </span>
                  <span className="hidden text-slate-600 sm:inline">{r.connection}</span>
                  <span className="h-1.5 w-12 overflow-hidden rounded-full bg-slate-200">
                    <span className="block h-full rounded-full bg-brand-500" style={{ width: `${r.score}%` }} />
                  </span>
                </li>
              ))}
            </ul>
          </Step>

          <Step n={3} icon={Mail} title="Review and send" body="One short email per founder, built only from facts you share. Edit it, switch the tone, regenerate, then test-send it to yourself.">
            <div className="rounded-lg border border-line bg-white p-4 text-[13px]">
              <p className="text-muted">
                To <span className="text-slate-700">{person.name}</span> · {company.name}
              </p>
              <p className="mt-1 font-medium text-ink">{email.subject}</p>
              <p className="mt-2 line-clamp-2 leading-relaxed text-slate-600">{email.body.split("\n").filter(Boolean)[1] ?? email.body}</p>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
                <span className="flex items-center gap-1.5 text-emerald-700">
                  <ShieldCheck className="size-3.5" /> Truth check passed · {email.factsUsed.length} facts used
                </span>
                <span className="rounded-md bg-brand-600 px-2.5 py-1 text-[11px] font-medium text-white">Send test to me</span>
              </div>
            </div>
          </Step>

          <Step n={4} icon={KanbanSquare} title="Track outreach" body="A pipeline from drafted to replied to meeting, with notes, follow-up reminders and one-click follow-up drafts.">
            <div className="grid grid-cols-4 gap-1.5 text-[11px] sm:gap-2">
              {[
                ["Drafted", 3],
                ["Sent", 2],
                ["Replied", 1],
                ["Meeting", 1],
              ].map(([stage, n]) => (
                <div key={stage} className="min-w-0 rounded-lg border border-line bg-white p-1.5 sm:p-2">
                  <p className="truncate font-medium text-muted">{stage}</p>
                  <div className="mt-2 space-y-1.5">
                    {Array.from({ length: Number(n) }, (_, i) => (
                      <span key={i} className="block h-5 rounded bg-slate-100" />
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-3 flex items-center gap-1.5 text-[12px] text-muted">
              <BellRing className="size-3.5 text-brand-600" /> Follow-ups surface when they are due
            </p>
          </Step>
        </div>
      </section>

      <section className="bg-canvas py-20">
        <div className="mx-auto grid max-w-6xl items-start gap-10 px-5 md:grid-cols-[1fr_1.1fr] md:px-8">
          <SectionHead eyebrow="Personalisation" title="Personal, and true by construction.">
            <p>
              Generic cold emails get ignored; invented ones get you blacklisted. Overlap writes each sentence from a specific fact, yours from your CV and theirs from a sourced record. A truth check then flags any school, company, number or name that doesn&apos;t trace back to one, including after your edits or an AI rewrite.
            </p>
            <ul className="mt-6 space-y-2 text-sm text-slate-700">
              {["Facts about founders cite the page they came from", "One connection, one line of proof, one clear ask", "Nothing sends on its own; you approve every email"].map((t) => (
                <li key={t} className="flex gap-2">
                  <BadgeCheck className="mt-0.5 size-4 shrink-0 text-emerald-600" /> {t}
                </li>
              ))}
            </ul>
          </SectionHead>
          <div className="card overflow-hidden">
            <div className="border-b border-line px-5 py-3">
              <p className="text-xs text-muted">
                To {person.name}, {person.role} at {company.name}
              </p>
              <p className="mt-0.5 text-sm font-semibold text-ink">{email.subject}</p>
            </div>
            <div className="px-5 py-4 text-[13.5px] leading-relaxed whitespace-pre-wrap text-slate-700">
              <Highlighted text={email.body} terms={terms} />
            </div>
            <div className="border-t border-line bg-slate-50 px-5 py-3">
              <p className="text-xs font-medium text-slate-500">Facts used</p>
              <ul className="mt-1.5 space-y-1 text-xs text-slate-600">
                {email.factsUsed.map((f) => (
                  <li key={f.id}>
                    <span className="font-medium text-ink">{f.origin === "you" ? "You" : f.origin === "them" ? person.firstName : company.name}:</span> {f.text}{" "}
                    {f.source && (
                      <a href={f.source} className="text-brand-700 underline" target="_blank" rel="noreferrer">
                        source
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {starters && (
        <section id="earn" className="scroll-mt-6 border-b border-line py-20">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 md:grid-cols-[1fr_1.1fr] md:px-8">
            <SectionHead eyebrow="Beyond cold email" title="Earn the intro before you ask for one.">
              <p>
                Founders answer people who have already helped. For {db.stats.starterCompanies} of these companies, Overlap finds open, unclaimed issues in their public GitHub that match your skills. Ship a fix, paste the pull request link, and your email cites it, but only after GitHub confirms the pull request is in their repo and was opened from your account.
              </p>
              <ul className="mt-6 space-y-2 text-sm text-slate-700">
                {[`${db.stats.starterIssues} open issues, refreshed from GitHub's public API`, "Ranked by your stack, beginner and docs labels, and recent activity", "A reminder to claim the issue first, so you never step on a maintainer"].map((t) => (
                  <li key={t} className="flex gap-2">
                    <BadgeCheck className="mt-0.5 size-4 shrink-0 text-emerald-600" /> {t}
                  </li>
                ))}
              </ul>
            </SectionHead>
            <div className="card overflow-hidden">
              <div className="flex items-center justify-between gap-2 border-b border-line px-5 py-3">
                <p className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                  <Hammer className="size-4 text-brand-600" /> Earn the intro · {starters.company.name}
                </p>
                <span className="rounded-lg bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-700">Live data for the sample CV</span>
              </div>
              <ul className="divide-y divide-line">
                {starters.issues.map(({ issue, fitsStack, docs, skill }) => (
                  <li key={issue.url} className="px-5 py-3">
                    <a href={issue.url} target="_blank" rel="noreferrer" className="text-sm font-medium text-ink hover:text-brand-700">
                      {issue.title}
                    </a>
                    <p className="mt-0.5 text-xs text-muted">
                      {issue.repo}#{issue.number} · {issue.comments} comment{issue.comments === 1 ? "" : "s"}
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {fitsStack && <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-[11px] font-medium text-emerald-700 ring-1 ring-emerald-100 ring-inset">{skill} is on your CV</span>}
                      {docs && <span className="rounded-md bg-brand-50 px-1.5 py-0.5 text-[11px] font-medium text-brand-700 ring-1 ring-brand-100 ring-inset">Docs: no setup needed</span>}
                      {issue.labels.slice(0, 2).map((l) => (
                        <span key={l} className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-700">
                          {l}
                        </span>
                      ))}
                    </div>
                  </li>
                ))}
              </ul>
              <div className="border-t border-line bg-slate-50 px-5 py-3 text-xs text-slate-600">
                <p className="font-medium text-slate-500">Once GitHub confirms your pull request, the email adds a line like:</p>
                <p className="mt-1 italic">&ldquo;Before writing, I opened a pull request on {starters.issues[0]?.issue.repo.split("/")[1]}: &hellip; (link)&rdquo;</p>
              </div>
            </div>
          </div>
        </section>
      )}

      {funnel && (
        <section id="emails" className="scroll-mt-6 py-20">
          <div className="mx-auto max-w-6xl px-5 md:px-8">
            <div className="grid items-end gap-8 lg:grid-cols-[1fr_auto]">
              <SectionHead eyebrow="The hard part" title="Finding the address nobody published.">
                Founders rarely list their email. Overlap stacks free, terms-respecting signals, from DNS records to public keyservers, and only calls an address verified when an independent source confirms that exact mailbox.
              </SectionHead>
              <div className="card max-w-xs px-6 py-5">
                <p className="text-xs font-semibold tracking-wide text-muted uppercase">Cost per 1,000 founders</p>
                <p className="mt-2 text-3xl font-semibold tracking-tight text-ink">
                  {COSTS[0].perThousand} <span className="text-base font-normal text-muted">here</span>
                </p>
                <p className="mt-1.5 text-[13px] leading-relaxed text-muted">≈ $15–30 at scale with a search API, SMTP checks and a catch-all verifier. SaaS finders: $19–65, with no proof.</p>
              </div>
            </div>
            <EmailFunnelView funnel={funnel} examples={evidenceExamples(db)} className="mt-12" />
            <p className="mt-6 max-w-3xl text-[13px] leading-relaxed text-muted">
              Off limits by choice: LinkedIn scraping, harvesting commit emails from GitHub, decoding addresses a site deliberately obfuscates, account-enumeration tricks on Google or Microsoft login pages, and data brokers.{" "}
              <a href={METHOD_URL} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 font-medium text-brand-700 hover:underline">
                Read the full method <ArrowUpRight className="size-3.5" />
              </a>
            </p>
          </div>
        </section>
      )}

      <section className="bg-canvas pt-20">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 md:grid-cols-2 md:px-8">
          <div>
            <SectionHead eyebrow="The database" title="A database I built myself.">
              Mapped covers investment bankers. This covers Indian startups I would want to work at as an engineer: product-led, still independent, with founders who still run them. Open knowledge bases barely cover them (Wikidata lists founders for 7 of the 143 I checked), so every record was researched from primary sources.
            </SectionHead>
            <div className="mt-6 flex flex-wrap gap-2">
              {sectors.map(([s, n]) => (
                <span key={s} className="rounded-full border border-line bg-white px-3 py-1 text-[13px] text-slate-700">
                  {SECTORS[s as keyof typeof SECTORS]} · {n}
                </span>
              ))}
            </div>
            <Link href="/app/data" className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-brand-700 hover:underline">
              Browse every record and source <ArrowRight className="size-4" />
            </Link>
          </div>
          <div className="grid grid-cols-2 content-start gap-3">
            {[
              [db.stats.sources, "distinct sources"],
              [db.stats.withEducation, "founders with education"],
              [db.stats.withExperience, "founders with past roles"],
              [db.stats.githubOrgs, "verified GitHub orgs"],
            ].map(([n, label]) => (
              <div key={label} className="card p-5">
                <p className="text-3xl font-semibold tracking-tight text-ink tabular-nums">{n}</p>
                <p className="mt-1 text-[13px] text-muted">{label}</p>
              </div>
            ))}
          </div>
        </div>
        <div className="mt-14 border-y border-line bg-white py-5">
          <Marquee items={names} />
        </div>
      </section>

      <section className="py-20">
        <div className="mx-auto max-w-6xl px-5 md:px-8">
          <SectionHead align="center" title="Frugal by design" />
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {[
              { icon: Lock, title: "Runs in your browser", body: "CV parsing, ranking and drafting happen on your device. The server only sends test emails and checks DNS." },
              { icon: Cpu, title: "Open-source AI, optional", body: "Polish drafts with Qwen2.5 or Phi-4-mini on your own GPU through WebGPU, or with Ollama. No keys, no per-token bills." },
              { icon: DatabaseIcon, title: "No database to pay for", body: "The founder database ships as a static file and your pipeline lives in local storage, so hosting fits in Vercel's free tier." },
            ].map(({ icon: Icon, title, body }) => (
              <div key={title} className="card p-6">
                <Icon className="size-5 text-brand-600" />
                <h3 className="mt-3 font-semibold text-ink">{title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="faq" className="scroll-mt-6 bg-canvas py-20">
        <div className="mx-auto max-w-3xl px-5">
          <SectionHead align="center" title="Questions" />
          <div className="mt-8">
            <Faq items={FAQ} />
          </div>
        </div>
      </section>

      <section className="sky py-20 text-center">
        <h2 className="px-5 font-display text-4xl text-white md:text-5xl">Upload your CV and see who you share ground with.</h2>
        <Link href="/app" className="mt-8 inline-flex h-12 items-center gap-2 rounded-xl bg-brand-600 px-6 text-[15px] font-medium text-white shadow-lg hover:bg-brand-700">
          Get started <ArrowRight className="size-4" />
        </Link>
      </section>
      <SiteFooter />
    </div>
  );
}

function Step({ n, icon: Icon, title, body, children }: { n: number; icon: LucideIcon; title: string; body: string; children: ReactNode }) {
  return (
    <article className="card flex min-w-0 flex-col p-6">
      <div className="flex items-center gap-2">
        <span className="flex size-7 items-center justify-center rounded-full bg-brand-50 text-xs font-semibold text-brand-700">{n}</span>
        <Icon className="size-4 text-brand-600" />
      </div>
      <h3 className="mt-3 text-lg font-semibold text-ink">{title}</h3>
      <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{body}</p>
      <div className="mt-5 flex-1 rounded-xl border border-line bg-slate-50/70 p-4">{children}</div>
    </article>
  );
}
