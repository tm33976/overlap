import { ArrowRight, BadgeCheck, Cpu, Database as DatabaseIcon, FileSearch, KanbanSquare, Lock, Mail, Upload, Users } from "lucide-react";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/site";
import dbJson from "@/data/db.json";
import { composeEmail } from "@/lib/compose";
import { rankPeople } from "@/lib/match";
import { SECTORS } from "@/lib/normalize";
import { sampleProfile } from "@/lib/sample-profile";
import type { Database } from "@/lib/types";

const db = dbJson as unknown as Database;

function preview() {
  const profile = sampleProfile();
  const matches = rankPeople(profile, db);
  const people = new Map(db.people.map((p) => [p.id, p]));
  const companies = new Map(db.companies.map((c) => [c.id, c]));
  const rows = matches.slice(0, 6).map((m, i) => {
    const p = people.get(m.personId)!;
    return { rank: i + 1, name: p.name, role: p.role, company: companies.get(p.companyId)!.name, connection: m.connection, score: m.score };
  });
  const top = matches.find((m) => m.reasons.some((r) => r.kind === "hometown")) ?? matches[0];
  const person = people.get(top.personId)!;
  const company = companies.get(person.companyId)!;
  const email = composeEmail({ profile, person, company, match: top, tone: "warm", length: "short", variant: 0 }, 2026);
  return { profile, rows, total: matches.length, email, person, company };
}

const FAQ = [
  ["Will founders get emails from this?", "No. During the assignment every send goes to your own inbox (or a test inbox that never delivers). The app has no way to reach a founder."],
  ["Where does the founder data come from?", "Company sites, official newsrooms and filings, Y Combinator pages, founders' own sites and reputable Indian business press. Every education entry, past role and fact links to its source. LinkedIn was not scraped."],
  ["How are founder emails found?", "DNS tells us who hosts each company's mail; published addresses on their own pages (and founders' personal sites) reveal the format; candidates are ranked by calibrated pattern priors; an SMTP check confirms mailboxes where port 25 is available."],
  ["Is my CV stored anywhere?", "No. It is read in your browser and kept in this browser's storage. There is no account and no server database."],
  ["Does it use AI?", "Optionally, and only open-source models: one running on your own GPU in the browser, or one served by Ollama on your machine. The default rule-based writer needs no model at all."],
] as const;

export default function Home() {
  const { rows, total, email, person, company } = preview();
  const sectors = Object.entries(db.companies.reduce<Record<string, number>>((acc, c) => ((acc[c.sector] = (acc[c.sector] ?? 0) + 1), acc), {})).sort((a, b) => b[1] - a[1]);

  return (
    <div className="bg-white">
      <div className="sky relative overflow-hidden pb-24">
        <SiteHeader />
        <section className="relative mx-auto max-w-4xl px-5 pt-12 text-center md:pt-20">
          <h1 className="font-display text-[44px] leading-[1.05] tracking-tight text-white md:text-7xl">
            Cold emails to Indian startup founders, built on what you share.
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-[17px] leading-relaxed text-white/90">
            <b className="font-semibold text-white">Overlap</b> reads your CV, ranks {db.stats.currentFounders} founders of {db.stats.recommendable} Indian startups by what you genuinely have in common, and drafts a short email where every claim has a source.
          </p>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <Link href="/app" className="inline-flex h-12 items-center gap-2 rounded-xl bg-brand-600 px-6 text-[15px] font-medium text-white shadow-[0_8px_24px_rgb(24_53_196_/_0.45)] hover:bg-brand-700">
              Try it out <ArrowRight className="size-4" />
            </Link>
            <Link href="/data" className="inline-flex h-12 items-center gap-2 rounded-xl bg-white/90 px-6 text-[15px] font-medium text-brand-800 hover:bg-white">
              See the database
            </Link>
          </div>
          <p className="mt-5 inline-flex items-center gap-1.5 text-[13px] text-white/85">
            <Lock className="size-3.5" /> Free, no sign-up, no API keys. Your CV never leaves your browser.
          </p>
        </section>

        <div className="relative mx-auto mt-16 max-w-5xl px-5">
          <div className="overflow-hidden rounded-2xl border border-white/60 bg-white shadow-[0_30px_80px_-20px_rgb(15_23_42_/_0.35)]">
            <div className="flex items-center justify-between border-b border-line px-5 py-3">
              <div>
                <p className="text-sm font-semibold text-ink">People</p>
                <p className="text-xs text-muted">{total} ranked for Aarav (sample CV: IIT Bombay, ex-Microsoft intern, from Jaipur)</p>
              </div>
              <span className="rounded-lg bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-700">Live output of the real engine</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-[13px]">
                <thead className="bg-slate-50 text-xs text-slate-500">
                  <tr>
                    <th className="px-5 py-2 font-medium">Rank</th>
                    <th className="py-2 font-medium">Person</th>
                    <th className="py-2 font-medium">Company</th>
                    <th className="py-2 font-medium">Connection</th>
                    <th className="py-2 pr-5 font-medium">Match</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.name} className="border-t border-line">
                      <td className="px-5 py-2.5 text-muted">{r.rank}</td>
                      <td className="py-2.5">
                        <span className="font-medium text-brand-700">{r.name}</span>
                        <span className="block text-xs text-muted">{r.role}</span>
                      </td>
                      <td className="py-2.5 font-medium text-ink">{r.company}</td>
                      <td className="py-2.5 text-slate-700">{r.connection}</td>
                      <td className="py-2.5 pr-5">
                        <span className="inline-flex items-center gap-2">
                          <span className="h-1.5 w-14 overflow-hidden rounded-full bg-slate-100">
                            <span className="block h-full rounded-full bg-brand-500" style={{ width: `${r.score}%` }} />
                          </span>
                          <span className="text-xs text-slate-600">{r.score}</span>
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

      <section id="how" className="mx-auto max-w-6xl px-5 py-20 md:px-8">
        <h2 className="text-center font-display text-4xl tracking-tight text-ink md:text-5xl">How it works</h2>
        <div className="mt-12 grid gap-5 md:grid-cols-4">
          {[
            { icon: Upload, title: "Add your background", body: "Upload a CV and answer two questions. Overlap pulls out your school, past companies, skills, projects and hometown. You fix anything it got wrong." },
            { icon: Users, title: "Find the right people", body: `Founders of ${db.stats.recommendable} Indian startups, ranked by shared school, employer, hometown, stack and the sectors you care about, with the reason for each.` },
            { icon: Mail, title: "Review and send", body: "A short email per founder, built only from facts you share. Edit it, change the tone, and test-send it to yourself." },
            { icon: KanbanSquare, title: "Track what happens", body: "A pipeline from sent to replied to meeting, with notes, follow-up reminders and one-click follow-up drafts." },
          ].map(({ icon: Icon, title, body }, i) => (
            <div key={title} className="card p-5">
              <div className="flex items-center gap-2">
                <span className="flex size-7 items-center justify-center rounded-full bg-brand-50 text-xs font-semibold text-brand-700">{i + 1}</span>
                <Icon className="size-4 text-brand-600" />
              </div>
              <h3 className="mt-3 font-semibold text-ink">{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-canvas py-20">
        <div className="mx-auto grid max-w-6xl items-start gap-10 px-5 md:grid-cols-[1fr_1.1fr] md:px-8">
          <div>
            <h2 className="font-display text-4xl tracking-tight text-ink md:text-5xl">Personal, and true by construction.</h2>
            <p className="mt-4 text-[15px] leading-relaxed text-slate-600">
              Generic cold emails get ignored; invented ones get you blacklisted. Overlap writes each sentence from a specific fact: yours from your CV, theirs from a sourced record. Then a truth check flags any school, company, number or name in the final text that does not trace back to a fact, including after your edits or an AI rewrite.
            </p>
            <ul className="mt-6 space-y-2 text-sm text-slate-700">
              <li className="flex gap-2">
                <BadgeCheck className="mt-0.5 size-4 shrink-0 text-emerald-600" /> Facts about founders cite the page they came from
              </li>
              <li className="flex gap-2">
                <BadgeCheck className="mt-0.5 size-4 shrink-0 text-emerald-600" /> One connection, one line of proof, one clear ask
              </li>
              <li className="flex gap-2">
                <BadgeCheck className="mt-0.5 size-4 shrink-0 text-emerald-600" /> You review every email; nothing sends on its own
              </li>
            </ul>
          </div>
          <div className="card overflow-hidden">
            <div className="border-b border-line px-5 py-3">
              <p className="text-xs text-muted">To {person.name}, {person.role} at {company.name}</p>
              <p className="mt-0.5 text-sm font-semibold text-ink">{email.subject}</p>
            </div>
            <pre className="px-5 py-4 font-sans text-[13.5px] leading-relaxed whitespace-pre-wrap text-slate-700">{email.body}</pre>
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

      <section className="mx-auto max-w-6xl px-5 py-20 md:px-8">
        <div className="grid gap-10 md:grid-cols-2">
          <div>
            <h2 className="font-display text-4xl tracking-tight text-ink md:text-5xl">A database I built myself.</h2>
            <p className="mt-4 text-[15px] leading-relaxed text-slate-600">
              Mapped covers investment bankers. This covers Indian startups I would want to work at as an engineer: product-led, still independent, with founders who still run them. Open knowledge bases barely cover them (Wikidata lists founders for 7 of the 143 I checked), so every record was researched from primary sources.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              {sectors.map(([s, n]) => (
                <span key={s} className="rounded-full border border-line px-3 py-1 text-[13px] text-slate-700">
                  {SECTORS[s as keyof typeof SECTORS]} · {n}
                </span>
              ))}
            </div>
            <Link href="/data" className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-brand-700 hover:underline">
              Browse every record and source <ArrowRight className="size-4" />
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {[
              [db.stats.companies, "startups researched"],
              [db.stats.people, "founders"],
              [db.stats.facts, "sourced facts"],
              [db.stats.sources, "distinct sources"],
              [db.stats.domainsAcceptingMail, "mail domains checked"],
              [db.stats.githubOrgs, "verified GitHub orgs"],
            ].map(([n, label]) => (
              <div key={label} className="card p-5">
                <p className="text-3xl font-semibold tracking-tight text-ink tabular-nums">{n}</p>
                <p className="mt-1 text-[13px] text-muted">{label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-canvas py-20">
        <div className="mx-auto max-w-6xl px-5 md:px-8">
          <h2 className="text-center font-display text-4xl tracking-tight text-ink md:text-5xl">Frugal by design</h2>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {[
              { icon: Lock, title: "Runs in your browser", body: "CV parsing, ranking and drafting happen on your device. The server only sends test emails and checks DNS." },
              { icon: Cpu, title: "Open-source AI, optional", body: "Polish drafts with Qwen2.5 or Phi-4-mini on your own GPU via WebGPU, or with Ollama locally. No keys, no per-token bills." },
              { icon: DatabaseIcon, title: "No database to pay for", body: "The founder database ships as a static file. Your pipeline lives in local storage. Hosting fits in Vercel's free tier." },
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

      <section className="mx-auto max-w-3xl px-5 py-20">
        <h2 className="text-center font-display text-4xl tracking-tight text-ink">Questions</h2>
        <div className="mt-8 divide-y divide-line rounded-2xl border border-line">
          {FAQ.map(([q, a]) => (
            <details key={q} className="group px-5 py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between font-medium text-ink">
                {q}
                <FileSearch className="size-4 text-slate-400 transition-transform group-open:rotate-12" />
              </summary>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="sky py-20 text-center">
        <h2 className="font-display text-4xl text-white md:text-5xl">Upload your CV and see who you share ground with.</h2>
        <Link href="/app" className="mt-8 inline-flex h-12 items-center gap-2 rounded-xl bg-brand-600 px-6 text-[15px] font-medium text-white shadow-lg hover:bg-brand-700">
          Get started <ArrowRight className="size-4" />
        </Link>
      </section>
      <SiteFooter />
    </div>
  );
}
