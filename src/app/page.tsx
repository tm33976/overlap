import { ArrowRight, ArrowUpRight, BellRing, Check, Cpu, HardDrive, ShieldCheck } from "lucide-react";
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

  const rows = matches.slice(0, 5).map((m) => {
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

  return { profile, rows, total: matches.length, venn, email, person, company, terms };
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
  const { profile, rows, total, venn, email, person, company, terms } = landing();
  const funnel = db.stats.email;
  const sectors = Object.entries(db.companies.reduce<Record<string, number>>((acc, c) => ((acc[c.sector] = (acc[c.sector] ?? 0) + 1), acc), {})).sort((a, b) => b[1] - a[1]);
  const names = db.companies
    .filter((c) => c.recommendable)
    .map((c) => c.name)
    .sort((a, b) => a.localeCompare(b));

  return (
    <div className="bg-night-950">
      <SiteHeader />

      {/* Hero */}
      <section className="grain relative overflow-hidden text-cream">
        <div aria-hidden className="pointer-events-none absolute -top-56 left-1/2 h-[760px] w-[1200px] -translate-x-1/2 bg-[radial-gradient(closest-side,rgb(242_107_22_/_0.24),transparent)]" />
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[linear-gradient(rgb(255_255_255_/_0.035)_1px,transparent_1px),linear-gradient(90deg,rgb(255_255_255_/_0.035)_1px,transparent_1px)] [mask-image:radial-gradient(ellipse_at_50%_30%,black,transparent_70%)] bg-[size:72px_72px]" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-14 px-5 pt-36 pb-16 md:px-8 lg:grid-cols-[1.08fr_1fr] lg:pt-44 lg:pb-24">
          <div className="animate-rise">
            <p className="eyebrow inline-flex items-center gap-2.5 rounded-full border border-white/10 bg-white/[0.03] px-3.5 py-1.5 text-night-300">
              <span className="size-1.5 animate-pulse-soft rounded-full bg-brand-400" />
              Cold email for India&apos;s startup scene
            </p>
            <h1 className="mt-7 font-display text-[54px] leading-[0.95] tracking-[-0.015em] text-balance md:text-[80px]">
              Write to founders about <em className="saffron-text pr-2">what you share.</em>
            </h1>
            <p className="mt-7 max-w-xl text-[17px] leading-relaxed text-night-300">
              Overlap reads your CV, ranks {db.stats.currentFounders} founders of {db.stats.recommendable} Indian startups by what you genuinely have in common, and drafts a short email in which every claim traces back to a source.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-3">
              <Link href="/app" className="btn-saffron group inline-flex h-12 items-center gap-2 rounded-full px-6 text-[15px] font-medium">
                Try it with your CV <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
              <Link href="/data" className="inline-flex h-12 items-center gap-2 rounded-full border border-white/15 px-6 text-[15px] text-cream transition-colors hover:border-white/30 hover:bg-white/5">
                See the database
              </Link>
            </div>
            <ul className="mt-7 flex flex-wrap gap-x-6 gap-y-2 text-[13px] text-night-400">
              {["Free, no sign-up", "No API keys", "Your CV never leaves your browser"].map((t) => (
                <li key={t} className="flex items-center gap-1.5">
                  <Check className="size-3.5 text-brand-400" /> {t}
                </li>
              ))}
            </ul>
          </div>
          <div className="animate-fade-in [animation-delay:150ms]">
            <Venn {...venn} />
          </div>
        </div>

        <div className="relative border-y border-white/10 bg-night-950/40">
          <dl className="mx-auto grid max-w-6xl grid-cols-2 px-5 md:grid-cols-4 md:px-8">
            {[
              [db.stats.recommendable, "Indian startups"],
              [db.stats.currentFounders, "founders, ranked"],
              [db.stats.facts, "sourced facts"],
              ["$0", "to run, no API keys"],
            ].map(([n, label], i) => (
              <div key={label} className={`flex flex-col-reverse gap-1 py-7 md:px-7 ${i % 2 ? "max-md:pl-5" : ""} ${i ? "md:border-l md:border-white/10" : "md:pl-0"} ${i % 2 ? "max-md:border-l max-md:border-white/10" : ""}`}>
                <dt className="eyebrow text-night-400">{label}</dt>
                <dd className="font-display text-[52px] leading-none text-cream tabular-nums">{n}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="relative scroll-mt-20 bg-night-950 py-24 text-cream md:py-32">
        <div className="mx-auto max-w-6xl px-5 md:px-8">
          <SectionHead eyebrow="How it works" title={<>Four screens. <em className="saffron-text pr-1">One honest email.</em></>}>
            The same flow as Mapped, rebuilt for engineers who want to work at Indian startups. Here it is running on a sample CV: Aarav, a third-year at IIT Bombay who interned at Microsoft and grew up in Jaipur.
          </SectionHead>

          <div className="mt-16 grid gap-5 md:grid-cols-2">
            <Step n="01" title="Add your background" body="Upload a CV, answer two questions. Overlap pulls out your school, past companies, skills, projects and hometown, and you correct anything it got wrong.">
              <dl className="divide-y divide-white/[0.07] text-[13px]">
                {[
                  ["School", profile.education.map((e) => `${e.school} · ${e.degree} ${e.field}`).join(", ")],
                  ["Experience", profile.experience.map((e) => cleanOrg(e.company)).join(" · ")],
                  ["Hometown", profile.hometown],
                  ["Skills", profile.skills.slice(0, 5).join(", ")],
                ].map(([k, v]) => (
                  <div key={k} className="flex gap-4 py-2.5">
                    <dt className="w-24 shrink-0 font-mono text-[11px] tracking-wider text-night-400 uppercase">{k}</dt>
                    <dd className="truncate text-night-300">{v}</dd>
                  </div>
                ))}
              </dl>
            </Step>

            <Step n="02" title="Find the right people" body={`All ${total} founders ranked by shared school, employer, hometown, stack and the sectors you care about. Every score comes with its reasons.`}>
              <ul className="space-y-1">
                {rows.slice(0, 4).map((r, i) => (
                  <li key={r.name} className="flex items-center gap-3 rounded-xl px-2 py-2 text-[13px] odd:bg-white/[0.03]">
                    <span className="w-4 font-mono text-[11px] text-night-400">{i + 1}</span>
                    <span className="min-w-0 flex-1 truncate">
                      <span className="text-cream">{r.name}</span> <span className="text-night-400">· {r.company}</span>
                    </span>
                    <span className="hidden text-night-300 sm:inline">{r.connection}</span>
                    <span className="h-1 w-12 overflow-hidden rounded-full bg-white/10">
                      <span className="block h-full rounded-full bg-brand-400" style={{ width: `${r.score}%` }} />
                    </span>
                  </li>
                ))}
              </ul>
            </Step>

            <Step n="03" title="Review and send" body="One short email per founder, built only from facts you share. Edit it, switch the tone, regenerate, then test-send it to yourself.">
              <div className="rounded-2xl border border-white/10 bg-night-950/60 p-4 text-[13px]">
                <p className="text-night-400">
                  To <span className="text-night-300">{person.name}</span> · {company.name}
                </p>
                <p className="mt-1 font-medium text-cream">{email.subject}</p>
                <p className="mt-2 line-clamp-2 leading-relaxed text-night-300">{email.body.split("\n").filter(Boolean)[1] ?? email.body}</p>
                <div className="mt-3 flex items-center justify-between gap-3 border-t border-white/10 pt-3">
                  <span className="flex items-center gap-1.5 text-emerald-300">
                    <ShieldCheck className="size-3.5" /> Truth check passed · {email.factsUsed.length} facts used
                  </span>
                  <span className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] text-cream">Send test to me</span>
                </div>
              </div>
            </Step>

            <Step n="04" title="Track outreach" body="A pipeline from drafted to replied to meeting, with notes, follow-up reminders and one-click follow-up drafts.">
              <div className="grid grid-cols-4 gap-2 text-[11px]">
                {[
                  ["Drafted", 3],
                  ["Sent", 2],
                  ["Replied", 1],
                  ["Meeting", 1],
                ].map(([stage, n]) => (
                  <div key={stage} className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-2">
                    <p className="font-mono tracking-wider text-night-400 uppercase">{stage}</p>
                    <div className="mt-2 space-y-1.5">
                      {Array.from({ length: Number(n) }, (_, i) => (
                        <span key={i} className="block h-5 rounded-md bg-white/[0.06]" />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              <p className="mt-3 flex items-center gap-1.5 text-[12px] text-night-400">
                <BellRing className="size-3.5 text-brand-300" /> Follow-ups surface when they are due
              </p>
            </Step>
          </div>
        </div>
      </section>

      {/* True by construction */}
      <section className="bg-canvas py-24 md:py-32">
        <div className="mx-auto grid max-w-6xl items-center gap-14 px-5 md:px-8 lg:grid-cols-[0.9fr_1.1fr]">
          <SectionHead tone="light" eyebrow="Personalisation" title={<>Personal, and <em className="text-brand-600">true by construction.</em></>}>
            <p>
              Generic cold emails get ignored; invented ones get you blacklisted. Overlap writes each sentence from a specific fact, yours from your CV and theirs from a sourced record. A truth check then flags any school, company, number or name that doesn&apos;t trace back to one, including after your edits or an AI rewrite.
            </p>
            <ul className="mt-7 space-y-3 text-[15px] text-slate-700">
              {["Facts about founders cite the page they came from", "One connection, one line of proof, one clear ask", "Nothing sends on its own; you approve every email"].map((t) => (
                <li key={t} className="flex gap-3">
                  <span className="mt-1 flex size-4 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white">
                    <Check className="size-2.5" strokeWidth={3} />
                  </span>
                  {t}
                </li>
              ))}
            </ul>
          </SectionHead>

          <div className="relative">
            <div aria-hidden className="absolute -inset-6 rounded-[2rem] bg-[radial-gradient(closest-side,rgb(242_107_22_/_0.14),transparent)]" />
            <article className="relative overflow-hidden rounded-2xl border border-line bg-white shadow-[0_40px_80px_-30px_rgb(60_35_10_/_0.35)]">
              <header className="border-b border-line px-6 py-4">
                <p className="font-mono text-[11px] tracking-wider text-muted uppercase">
                  To {person.name} · {person.role}, {company.name}
                </p>
                <p className="mt-1.5 text-[15px] font-semibold text-ink">{email.subject}</p>
              </header>
              <div className="px-6 py-5 text-[14.5px] leading-[1.7] whitespace-pre-wrap text-slate-700">
                <Highlighted text={email.body} terms={terms} />
              </div>
              <footer className="border-t border-line bg-canvas/60 px-6 py-4">
                <p className="eyebrow text-muted">Facts used</p>
                <ol className="mt-2.5 space-y-1.5 text-[13px] text-slate-600">
                  {email.factsUsed.map((f, i) => (
                    <li key={f.id} className="flex gap-2.5">
                      <span className="font-mono text-[11px] text-brand-700">{String(i + 1).padStart(2, "0")}</span>
                      <span>
                        <span className="font-medium text-ink">{f.origin === "you" ? "You" : f.origin === "them" ? person.firstName : company.name}:</span> {f.text}
                        {f.source && (
                          <a href={f.source} className="ml-1.5 inline-flex items-center gap-0.5 text-brand-700 hover:underline" target="_blank" rel="noreferrer">
                            source <ArrowUpRight className="size-3" />
                          </a>
                        )}
                      </span>
                    </li>
                  ))}
                </ol>
              </footer>
            </article>
          </div>
        </div>
      </section>

      {/* Finding emails */}
      {funnel && (
        <section id="emails" className="grain relative scroll-mt-20 overflow-hidden bg-night-950 py-24 text-cream md:py-32">
          <div aria-hidden className="pointer-events-none absolute top-0 right-[-20%] h-[600px] w-[800px] bg-[radial-gradient(closest-side,rgb(242_107_22_/_0.12),transparent)]" />
          <div className="relative mx-auto max-w-6xl px-5 md:px-8">
            <div className="grid items-end gap-8 lg:grid-cols-[1fr_auto]">
              <SectionHead eyebrow="The hard part" title={<>Finding the address <em className="saffron-text pr-1">nobody published.</em></>}>
                Founders rarely list their email. Overlap stacks free, terms-respecting signals, from DNS records to public keyservers, and only calls an address verified when an independent source confirms that exact mailbox.
              </SectionHead>
              <div className="max-w-xs rounded-2xl border border-white/10 bg-white/[0.03] px-6 py-5">
                <p className="eyebrow text-night-400">Cost per 1,000 founders</p>
                <p className="mt-2 font-display text-[40px] leading-none">
                  {COSTS[0].perThousand} <span className="text-[22px] text-night-400">here</span>
                </p>
                <p className="mt-1.5 text-[13px] leading-relaxed text-night-400">≈ $15–30 at scale with a search API, SMTP checks and a catch-all verifier. SaaS finders: $19–65, with no proof.</p>
              </div>
            </div>
            <EmailFunnelView funnel={funnel} examples={evidenceExamples(db)} className="mt-14" />
            <p className="mt-8 max-w-3xl text-[13px] leading-relaxed text-night-400">
              Off limits by choice: LinkedIn scraping, harvesting commit emails from GitHub, decoding addresses a site deliberately obfuscates, account-enumeration tricks on Google or Microsoft login pages, and data brokers.{" "}
              <a href={METHOD_URL} target="_blank" rel="noreferrer" className="text-brand-300 hover:underline">
                Read the full method
              </a>
              .
            </p>
          </div>
        </section>
      )}

      {/* Database */}
      <section className="overflow-hidden bg-canvas py-24 md:py-32">
        <div className="mx-auto max-w-6xl px-5 md:px-8">
          <div className="grid items-end gap-12 lg:grid-cols-[1.1fr_0.9fr]">
            <SectionHead tone="light" eyebrow="The database" title={<>A database <em className="text-brand-600">I built myself.</em></>}>
              Mapped covers investment bankers. This covers Indian startups I would want to work at as an engineer: product-led, still independent, with founders who still run them. Open knowledge bases barely cover them (Wikidata lists founders for 7 of the 143 I checked), so every record was researched from primary sources.
            </SectionHead>
            <dl className="grid grid-cols-3 gap-px overflow-hidden rounded-2xl border border-line bg-line">
              {[
                [db.stats.sources, "distinct sources"],
                [db.stats.withEducation, "founders with education"],
                [db.stats.githubOrgs, "verified GitHub orgs"],
              ].map(([n, label]) => (
                <div key={label} className="flex flex-col-reverse gap-1 bg-white p-5">
                  <dt className="text-[12px] leading-snug text-muted">{label}</dt>
                  <dd className="font-display text-[40px] leading-none text-ink tabular-nums">{n}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
        <div className="mt-16 border-y border-line py-6">
          <Marquee items={names} />
        </div>
        <div className="mx-auto mt-10 flex max-w-6xl flex-wrap items-center justify-between gap-6 px-5 md:px-8">
          <ul className="flex flex-wrap gap-2">
            {sectors.map(([s, n]) => (
              <li key={s} className="rounded-full border border-line bg-white px-3.5 py-1.5 text-[13px] text-slate-700">
                {SECTORS[s as keyof typeof SECTORS]} <span className="font-mono text-[11px] text-muted">{n}</span>
              </li>
            ))}
          </ul>
          <Link href="/data" className="group inline-flex items-center gap-1.5 text-[15px] font-medium text-ink">
            Browse every record and source <ArrowRight className="size-4 text-brand-600 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
      </section>

      {/* Frugal */}
      <section className="border-t border-line bg-canvas pb-24 md:pb-32">
        <div className="mx-auto grid max-w-6xl gap-px overflow-hidden border-b border-line md:grid-cols-3 md:border-b-0">
          {[
            { icon: HardDrive, title: "Runs in your browser", body: "CV parsing, ranking and drafting happen on your device. The server only sends test emails and checks DNS." },
            { icon: Cpu, title: "Open-source AI, optional", body: "Polish drafts with Qwen2.5 or Phi-4-mini on your own GPU through WebGPU, or with Ollama. No keys, no per-token bills." },
            { icon: ShieldCheck, title: "Nothing to pay for", body: "The database ships as a static file and your pipeline lives in local storage, so hosting fits in Vercel's free tier." },
          ].map(({ icon: Icon, title, body }) => (
            <div key={title} className="px-5 pt-14 md:px-8">
              <Icon className="size-5 text-brand-600" strokeWidth={1.75} />
              <h3 className="mt-5 font-display text-[28px] leading-tight text-ink">{title}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-slate-600">{body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="scroll-mt-20 bg-canvas pb-24 md:pb-32">
        <div className="mx-auto grid max-w-6xl gap-12 px-5 md:px-8 lg:grid-cols-[0.8fr_1.2fr]">
          <SectionHead tone="light" eyebrow="Questions" title={<>Before you <em className="text-brand-600">ask.</em></>} />
          <Faq items={FAQ} />
        </div>
      </section>

      {/* Closing CTA */}
      <section className="grain relative overflow-hidden bg-night-950 py-28 text-center text-cream md:py-36">
        <div aria-hidden className="pointer-events-none absolute bottom-[-60%] left-1/2 h-[700px] w-[1100px] -translate-x-1/2 bg-[radial-gradient(closest-side,rgb(242_107_22_/_0.28),transparent)]" />
        <div className="relative mx-auto max-w-3xl px-5">
          <h2 className="font-display text-[48px] leading-[0.98] tracking-[-0.01em] md:text-[72px]">
            Upload your CV. <em className="saffron-text pr-2">See who you share ground with.</em>
          </h2>
          <Link href="/app" className="btn-saffron group mt-10 inline-flex h-12 items-center gap-2 rounded-full px-7 text-[15px] font-medium">
            Get started, it&apos;s free <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}

function Step({ n, title, body, children }: { n: string; title: string; body: string; children: ReactNode }) {
  return (
    <article className="group flex flex-col rounded-3xl border border-white/10 bg-gradient-to-b from-white/[0.045] to-white/[0.01] p-7 transition-colors hover:border-white/20">
      <p className="font-mono text-[12px] text-brand-300">{n}</p>
      <h3 className="mt-4 font-display text-[32px] leading-tight text-cream">{title}</h3>
      <p className="mt-2 max-w-md text-[15px] leading-relaxed text-night-300">{body}</p>
      <div className="mt-7 flex-1 rounded-2xl border border-white/[0.07] bg-night-900/70 p-4">{children}</div>
    </article>
  );
}
