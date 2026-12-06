"use client";

import { CheckCircle2, GitPullRequest, Hammer, MessageSquare } from "lucide-react";
import { useState } from "react";
import { contributionFor, githubLogin, rankStarters, verifyPull } from "@/lib/starters";
import { useStore } from "@/lib/store";
import type { Company } from "@/lib/types";
import { timeAgo, toast, useNow } from "@/lib/use-data";
import { Badge, Button, Input } from "./ui";

export function EarnTheIntro({ company }: { company: Company }) {
  const profile = useStore((s) => s.profile);
  const setProfile = useStore((s) => s.setProfile);
  const now = useNow();
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!profile || !company.github) return null;

  const ranked = rankStarters(profile, company).slice(0, 3);
  const mine = contributionFor(profile, company);
  const login = githubLogin(profile);

  const add = async () => {
    setBusy(true);
    setError(null);
    const result = await verifyPull(url, profile, company, Date.now());
    setBusy(false);
    if (!result.contribution) return setError(result.error ?? "Could not add that pull request.");
    setProfile({ ...profile, contributions: [...(profile.contributions ?? []).filter((c) => c.companyId !== company.id), result.contribution] });
    setUrl("");
    toast(`Proof added. New ${company.name} drafts will mention it; use "New wording" to refresh an existing one.`, "success");
  };

  const remove = () => setProfile({ ...profile, contributions: (profile.contributions ?? []).filter((c) => c.companyId !== company.id) });

  return (
    <section className="border-t border-line bg-brand-50/40 px-5 py-4">
      <h3 className="mb-1.5 flex items-center gap-1.5 text-[13px] font-semibold tracking-wide text-brand-700 uppercase">
        <Hammer className="size-3.5" /> Earn the intro
      </h3>
      <p className="text-[13px] leading-relaxed text-slate-600">
        Founders answer people who have already helped.{" "}
        {ranked.length
          ? `Here are open, unclaimed issues in ${company.name}'s public repos you could fix before writing.`
          : `No open issues are labelled in ${company.name}'s public repos right now, but a fix to anything in github.com/${company.github.org} counts.`}
      </p>

      {ranked.length > 0 && (
        <ul className="mt-3 space-y-2">
          {ranked.map(({ issue, fitsStack, docs, skill }) => (
            <li key={issue.url} className="rounded-lg border border-line bg-white p-3">
              <a href={issue.url} target="_blank" rel="noreferrer" className="text-sm font-medium text-ink hover:text-brand-700">
                {issue.title}
              </a>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted">
                <span>
                  {issue.repo}#{issue.number}
                </span>
                <span>updated {timeAgo(Date.parse(issue.updatedAt), now) || issue.updatedAt.slice(0, 10)}</span>
                <span className="inline-flex items-center gap-0.5">
                  <MessageSquare className="size-3" /> {issue.comments}
                </span>
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1">
                {fitsStack && <Badge tone="green">{skill} is on your CV</Badge>}
                {docs && <Badge tone="brand">Docs: no setup needed</Badge>}
                {issue.labels.slice(0, 3).map((l) => (
                  <Badge key={l}>{l}</Badge>
                ))}
              </div>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-2 text-xs text-muted">Comment on the issue to claim it before you start, so nobody duplicates work.</p>

      {mine ? (
        <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-[13px]">
          <p className="flex items-center gap-1.5 font-medium text-emerald-800">
            <CheckCircle2 className="size-4" />
            {mine.state === "merged" ? "Merged" : mine.state === "open" ? "Pull request open" : "Pull request closed"} · opened by @{mine.author}, the GitHub on your profile
          </p>
          <a href={mine.url} target="_blank" rel="noreferrer" className="mt-1 block text-emerald-900 underline decoration-emerald-300 underline-offset-2">
            {mine.repo}#{mine.number}: {mine.title}
          </a>
          <p className="mt-1.5 text-xs text-emerald-800/80">
            Your emails to {company.name} now cite it.{" "}
            <button type="button" onClick={remove} className="underline underline-offset-2 hover:text-emerald-900">
              Remove
            </button>
          </p>
        </div>
      ) : login ? (
        <div className="mt-3">
          <label htmlFor={`pr-${company.id}`} className="text-[13px] font-medium text-ink">
            Shipped a fix? Paste the pull request link
          </label>
          <div className="mt-1.5 flex gap-2">
            <Input id={`pr-${company.id}`} value={url} onChange={(e) => setUrl(e.target.value)} placeholder={`https://github.com/${company.github.org}/…/pull/123`} />
            <Button variant="primary" onClick={add} loading={busy} disabled={!url.trim()} icon={<GitPullRequest className="size-4" />}>
              Add proof
            </Button>
          </div>
          <p className="mt-1 text-xs text-muted">We check with GitHub that it is a real pull request in {company.name}&apos;s repos, opened by @{login}. Only then does your email mention it.</p>
          {error && <p className="mt-1.5 text-xs text-rose-600">{error}</p>}
        </div>
      ) : (
        <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">Add your GitHub link to your profile first. It is how we confirm a pull request is yours before an email mentions it.</p>
      )}
    </section>
  );
}
