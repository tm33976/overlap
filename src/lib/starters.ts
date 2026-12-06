import { LANGUAGE_TO_SKILL } from "./normalize";
import type { Company, Contribution, Profile, StarterIssue } from "./types";

export type RankedStarter = { issue: StarterIssue; fitsStack: boolean; docs: boolean; skill: string | null };

const DOCS = /^docs?$|documentation/i;
// Repo "languages" that are templates or markup, not a skill to match on.
const TEMPLATE_LANGUAGE: Record<string, string> = { "Go Template": "Go", HTML: "", "Jupyter Notebook": "Python", Shell: "" };

export function rankStarters(profile: Profile, company: Company): RankedStarter[] {
  const skills = new Set(profile.skills.map((s) => s.toLowerCase()));
  return (company.github?.starterIssues ?? [])
    .map((issue) => {
      const raw = issue.language ?? "";
      const skill = raw in TEMPLATE_LANGUAGE ? TEMPLATE_LANGUAGE[raw] || null : LANGUAGE_TO_SKILL[raw] ?? (raw || null);
      const fitsStack = Boolean(skill && skills.has(skill.toLowerCase()));
      const docs = issue.labels.some((l) => DOCS.test(l));
      return { issue, fitsStack, docs, skill, rank: issue.score + (fitsStack ? 3 : 0) + (docs ? 1 : 0) };
    })
    .sort((a, b) => b.rank - a.rank)
    .map(({ issue, fitsStack, docs, skill }) => ({ issue, fitsStack, docs, skill }));
}

export function contributionFor(profile: Profile, company: Company): Contribution | null {
  return profile.contributions?.find((c) => c.companyId === company.id) ?? null;
}

export function parsePullUrl(raw: string): { owner: string; repo: string; number: number } | null {
  const m = raw.trim().match(/^https?:\/\/(?:www\.)?github\.com\/([\w.-]+)\/([\w.-]+)\/pull\/(\d+)(?:[/?#].*)?$/i);
  return m ? { owner: m[1], repo: m[2], number: Number(m[3]) } : null;
}

export function githubLogin(profile: Profile): string | null {
  const m = profile.links.github?.match(/github\.com\/([\w-]+)/i);
  return m ? m[1] : null;
}

// Looks the pull request up on GitHub's public API (no key; 60 requests an
// hour per IP is plenty for this). The pull request must be in the company's
// own org; when the profile has a GitHub link, the author must match it.
export async function verifyPull(raw: string, profile: Profile, company: Company, now: number): Promise<{ contribution?: Contribution; error?: string }> {
  const parsed = parsePullUrl(raw);
  if (!parsed) return { error: "Paste a pull request link, like https://github.com/org/repo/pull/123." };
  const org = company.github?.org;
  if (!org || parsed.owner.toLowerCase() !== org.toLowerCase()) return { error: `That pull request is not in ${company.name}'s GitHub (${org ?? "none found"}).` };
  let data: { title?: string; html_url?: string; state?: string; merged_at?: string | null; user?: { login?: string } };
  try {
    const res = await fetch(`https://api.github.com/repos/${parsed.owner}/${parsed.repo}/pulls/${parsed.number}`, { headers: { Accept: "application/vnd.github+json" } });
    if (res.status === 404) return { error: "GitHub has no such pull request. Check the link." };
    if (!res.ok) return { error: `GitHub did not answer (${res.status}). Try again in a minute.` };
    data = await res.json();
  } catch {
    return { error: "Could not reach GitHub. Check your connection and try again." };
  }
  const author = data.user?.login ?? "";
  const login = githubLogin(profile);
  if (login && author.toLowerCase() !== login.toLowerCase()) {
    return { error: `That pull request was opened by @${author}, not by the GitHub account on your profile (@${login}).` };
  }
  return {
    contribution: {
      companyId: company.id,
      url: data.html_url ?? raw.trim(),
      repo: `${parsed.owner}/${parsed.repo}`,
      number: parsed.number,
      title: (data.title ?? "").trim().slice(0, 140),
      state: data.merged_at ? "merged" : data.state === "closed" ? "closed" : "open",
      verified: login ? "author" : "exists",
      author,
      addedAt: now,
    },
  };
}
