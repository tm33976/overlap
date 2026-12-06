"use client";

import { Briefcase, ExternalLink, GitBranch, GraduationCap, Loader2, Mail, MapPin, ShieldCheck, Sparkles, Star, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { SECTORS } from "@/lib/normalize";
import { PATTERNS } from "@/lib/email/patterns";
import type { Company, Match, Person } from "@/lib/types";
import { EarnTheIntro } from "./earn-intro";
import { Avatar, Badge, Button, EmailStatus, SourceLink, cn } from "./ui";

type VerifyResult = { provider: string; mx: string[]; spf: boolean; dmarc: string | null; checks: { name: string; ok: boolean | null; detail: string }[]; checkedAt: string };

function Section({ title, icon, children }: { title: string; icon?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="border-t border-line px-5 py-4">
      <h3 className="mb-2.5 flex items-center gap-1.5 text-[13px] font-semibold tracking-wide text-slate-500 uppercase">
        {icon}
        {title}
      </h3>
      {children}
    </section>
  );
}

export function ProfilePanel({
  person,
  company,
  match,
  hasDraft,
  onClose,
  onDraft,
}: {
  person: Person;
  company: Company;
  match: Match | undefined;
  hasDraft: boolean;
  onClose: () => void;
  onDraft: () => void;
}) {
  const [verify, setVerify] = useState<VerifyResult | null>(null);
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const runCheck = async () => {
    setChecking(true);
    setCheckError(null);
    try {
      const res = await fetch("/api/verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: person.email.best?.address, domain: company.emailDomain }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Check failed");
      setVerify(data);
    } catch (e) {
      setCheckError(e instanceof Error ? e.message : "Check failed");
    } finally {
      setChecking(false);
    }
  };

  const intel = company.emailIntel;
  const patternLabel = intel.pattern ? PATTERNS.find((p) => p.id === intel.pattern)?.label : null;
  const sources = [...new Set([...company.sources.map((s) => s.url), ...person.education.map((e) => e.source), ...person.experience.map((e) => e.source), ...person.facts.map((f) => f.source), person.hometown?.source].filter(Boolean) as string[])];

  return (
    <div className="fixed inset-0 z-40 flex justify-end" role="dialog" aria-modal="true" aria-label={`${person.name} profile`}>
      <button className="absolute inset-0 animate-fade-in bg-slate-900/20" onClick={onClose} aria-label="Close profile" />
      <aside className="scroll-thin relative flex h-full w-full max-w-[560px] animate-rise flex-col overflow-y-auto bg-white shadow-2xl">
        <div className="sticky top-0 z-10 flex items-start gap-3 border-b border-line bg-white/95 px-5 py-4 backdrop-blur">
          <Avatar name={person.name} size="lg" />
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-semibold text-ink">{person.name}</h2>
            <p className="text-sm text-slate-600">
              {person.role} at <span className="font-medium text-ink">{company.name}</span>
            </p>
            <p className="mt-0.5 flex items-center gap-1 text-xs text-muted">
              <MapPin className="size-3" /> {person.location ?? company.hq}
            </p>
            {match && (
              <div className="mt-2 flex flex-wrap gap-1">
                {match.reasons.slice(0, 4).map((r) => (
                  <Badge key={r.label} tone={["school", "company", "hometown", "worked-there", "school-group"].includes(r.kind) ? "brand" : "neutral"}>
                    {r.label}
                  </Badge>
                ))}
              </div>
            )}
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-ink" aria-label="Close">
            <X className="size-5" />
          </button>
        </div>

        {match && match.reasons.length > 0 && (
          <Section title={`Why ${person.firstName}`} icon={<Sparkles className="size-3.5" />}>
            <ul className="space-y-3">
              {match.reasons.map((r) => (
                <li key={r.label} className="text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-ink">{r.label}</span>
                    <span className="text-xs text-muted tabular-nums">+{r.weight}</span>
                  </div>
                  <p className="text-[13px] text-slate-600">{r.detail}</p>
                  <p className="mt-0.5 text-xs text-muted">
                    You: {r.userFact} · Them: {r.theirFact} {r.source && <SourceLink href={r.source}>source</SourceLink>}
                  </p>
                </li>
              ))}
            </ul>
          </Section>
        )}

        <EarnTheIntro company={company} />

        <Section title="Experience" icon={<Briefcase className="size-3.5" />}>
          <ul className="space-y-2.5 text-sm">
            <li>
              <p className="font-medium text-ink">{person.role}</p>
              <p className="text-[13px] text-slate-600">
                {company.name} {company.founded ? `· since ${company.founded}` : ""}{" "}
                {person.status === "former" && <Badge tone="amber">No longer at company</Badge>}
                {person.status === "unverified" && <Badge tone="amber">Current role unconfirmed</Badge>}
              </p>
            </li>
            {person.experience.map((x) => (
              <li key={x.company + x.role}>
                <p className="font-medium text-ink">{x.role ?? x.company}</p>
                <p className="text-[13px] text-slate-600">
                  {x.role ? x.company : "Earlier role"} <SourceLink href={x.source} />
                </p>
              </li>
            ))}
            {!person.experience.length && <li className="text-[13px] text-muted">No earlier roles found in public sources.</li>}
          </ul>
        </Section>

        <Section title="Education" icon={<GraduationCap className="size-3.5" />}>
          <ul className="space-y-2.5 text-sm">
            {person.education.map((e) => (
              <li key={e.school + e.degree}>
                <p className="font-medium text-ink">{e.school}</p>
                <p className="text-[13px] text-slate-600">
                  {[e.degree, e.field, e.endYear].filter(Boolean).join(" · ") || "Studied here"} <SourceLink href={e.source} />
                </p>
              </li>
            ))}
            {!person.education.length && <li className="text-[13px] text-muted">Not found in public sources.</li>}
          </ul>
        </Section>

        {person.facts.length > 0 && (
          <Section title="Worth knowing">
            <ul className="space-y-2 text-[13px] text-slate-700">
              {person.facts.map((f) => (
                <li key={f.text}>
                  {f.text} <SourceLink href={f.source} />
                </li>
              ))}
            </ul>
          </Section>
        )}

        <Section title={`About ${company.name}`}>
          <p className="text-sm text-slate-700">{company.oneLiner}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Badge tone="brand">{SECTORS[company.sector]}</Badge>
            {company.founded && <Badge>Founded {company.founded}</Badge>}
            <Badge>{company.hq}</Badge>
            {company.stage && <Badge title={company.stage}>{company.stage.split(";")[0]}</Badge>}
            {company.headcount && <Badge>{company.headcount}</Badge>}
          </div>
          {company.github && (
            <div className="mt-3 rounded-lg bg-canvas p-3 text-[13px]">
              <a href={company.github.url} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 font-medium text-ink hover:text-brand-700">
                <GitBranch className="size-3.5" /> github.com/{company.github.org}
              </a>
              <p className="mt-1 text-slate-600">
                {company.github.activeRepos} active repos · {company.github.totalStars.toLocaleString("en-IN")} stars · {company.github.languages.slice(0, 5).join(", ")}
              </p>
              {company.github.topRepos.length > 0 && (
                <ul className="mt-1.5 space-y-0.5">
                  {company.github.topRepos.map((r) => (
                    <li key={r.name} className="flex items-center gap-1 text-slate-600">
                      <Star className="size-3 text-amber-500" /> {r.stars.toLocaleString("en-IN")}{" "}
                      <a href={r.url} target="_blank" rel="noreferrer" className="font-medium text-ink hover:underline">
                        {r.name}
                      </a>
                      {r.description && <span className="truncate text-muted">: {r.description}</span>}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          <p className="mt-3 text-[13px] font-medium text-ink">Why it made my list</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[13px] text-slate-600">
            {company.fit.reasons.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
          {company.notes && <p className="mt-2 text-xs text-muted">{company.notes}</p>}
          <a href={company.website} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-[13px] text-brand-700 hover:underline">
            {company.domain} <ExternalLink className="size-3" />
          </a>
        </Section>

        <Section title="Email" icon={<Mail className="size-3.5" />}>
          {person.email.best ? (
            <div className="rounded-lg border border-line p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-sm text-ink">{person.email.best.address}</span>
                <EmailStatus status={person.email.best.status} />
              </div>
              <p className="mt-1 text-xs text-muted">
                {person.email.best.why}
                {person.email.best.source && (
                  <a href={person.email.best.source} target="_blank" rel="noreferrer" className="ml-1.5 inline-flex items-center gap-0.5 text-brand-700 hover:underline">
                    proof <ExternalLink className="size-3" />
                  </a>
                )}
              </p>
            </div>
          ) : (
            <p className="text-sm text-muted">No deliverable address.</p>
          )}
          {person.email.candidates.length > 1 && (
            <details className="mt-2 text-[13px]">
              <summary className="cursor-pointer text-slate-600">Other candidates</summary>
              <ul className="mt-1.5 space-y-1">
                {person.email.candidates.slice(1).map((c) => (
                  <li key={c.address} className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs text-slate-700">{c.address}</span>
                    <span className="text-xs text-muted tabular-nums">{Math.round(c.confidence * 100)}%</span>
                  </li>
                ))}
              </ul>
            </details>
          )}
          <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-slate-600">
            <span>Mail host</span>
            <span className="text-ink">{intel.provider}</span>
            <span>Format on {intel.domain}</span>
            <span className="text-ink">
              {patternLabel
                ? `${patternLabel} (${intel.patternBasis === "published" ? `confirmed by ${intel.patternSupport} known address${intel.patternSupport === 1 ? "" : "es"}` : intel.patternBasis === "named" ? "seen on their site" : "inferred"})`
                : "Not published; using priors"}
            </span>
            <span>SPF / DMARC</span>
            <span className="text-ink">
              {intel.spf ? "SPF" : "no SPF"} / {intel.dmarc ? `DMARC ${intel.dmarc}` : "no DMARC"}
            </span>
            <span>Pages checked</span>
            <span className="text-ink">
              {intel.pagesChecked} public pages{intel.robotsBlocked ? `, ${intel.robotsBlocked} skipped (robots.txt)` : ""}
            </span>
            <span>Mailbox check</span>
            <span className="text-ink">{intel.smtpChecked ? (intel.catchAll ? "Catch-all domain" : "SMTP checked") : "Pending (needs port 25)"}</span>
          </div>
          {intel.evidence.length > 0 && (
            <p className="mt-2 text-xs text-muted">
              Evidence: {intel.evidence.map((e) => e.masked).join(", ")} on <SourceLink href={intel.evidence[0].page} />
            </p>
          )}
          <Button size="sm" variant="secondary" className="mt-3" onClick={runCheck} disabled={checking} icon={checking ? <Loader2 className="size-3.5 animate-spin" /> : <ShieldCheck className="size-3.5" />}>
            Check domain live
          </Button>
          {checkError && <p className="mt-2 text-xs text-rose-600">{checkError}</p>}
          {verify && (
            <ul className="mt-2 space-y-1 rounded-lg bg-canvas p-2.5 text-xs">
              {verify.checks.map((c) => (
                <li key={c.name} className="flex gap-2">
                  <span className={cn("w-4 shrink-0 font-semibold", c.ok === true ? "text-emerald-600" : c.ok === false ? "text-rose-600" : "text-slate-400")}>{c.ok === true ? "✓" : c.ok === false ? "✕" : "–"}</span>
                  <span className="w-28 shrink-0 text-slate-500">{c.name}</span>
                  <span className="text-slate-700">{c.detail}</span>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section title={`Sources (${sources.length})`}>
          <ul className="space-y-1">
            {sources.map((s) => (
              <li key={s} className="truncate">
                <SourceLink href={s}>{s.replace(/^https?:\/\/(www\.)?/, "").slice(0, 90)}</SourceLink>
              </li>
            ))}
          </ul>
        </Section>

        <div className="sticky bottom-0 mt-auto flex items-center justify-between gap-2 border-t border-line bg-white px-5 py-3">
          <span className="text-xs text-muted">Match score {match?.score ?? "–"}/100</span>
          {hasDraft ? (
            <Link href={`/app/drafts?person=${person.id}`} className="inline-flex h-9 items-center rounded-lg bg-brand-600 px-3.5 text-sm font-medium text-white hover:bg-brand-700">
              Open draft
            </Link>
          ) : (
            <Button variant="primary" onClick={onDraft} disabled={!person.current}>
              Draft email
            </Button>
          )}
        </div>
      </aside>
    </div>
  );
}
