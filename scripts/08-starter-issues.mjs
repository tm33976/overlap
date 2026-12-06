// Step 8: open starter issues in each company's verified GitHub org, so a
// candidate can ship a small fix before writing ("earn the intro"). Public
// GitHub REST API only; GITHUB_TOKEN (e.g. `gh auth token`) raises rate limits.
//   in:  src/data/db.json (verified orgs)
//   out: data/raw/starter-issues.json
import { fetchCached, readJson, writeJson } from "./lib/net.mjs";

const token = process.env.GITHUB_TOKEN;
const headers = { Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", ...(token ? { Authorization: `Bearer ${token}` } : {}) };
const gh = (path, opts = {}) => fetchCached(`https://api.github.com${path}`, { headers, gapMs: token ? 900 : 6500, ttlHours: 24, ...opts });

// Beginner labels are rare and usually already claimed, so ordinary labelled
// issues count too; the ranking puts approachable ones first.
const LABELS = ["good first issue", "good-first-issue", "help wanted", "first-timers-only", "beginner", "easy", "documentation", "docs", "bug", "enhancement"];
const GOOD_FIRST = /good.?first|first.?timers|beginner|easy|starter/i;
const LABEL_SCORE = [
  [GOOD_FIRST, 4],
  [/help.?wanted/i, 3],
  [/^docs?$|documentation/i, 3],
  [/bug/i, 2],
  [/enhancement|feature/i, 1],
];
const since = new Date(Date.now() - 365 * 86400_000).toISOString().slice(0, 10);

const db = await readJson("src/data/db.json");
const repoCache = new Map();
async function repoInfo(fullName) {
  if (!repoCache.has(fullName)) {
    const res = await gh(`/repos/${fullName}`);
    repoCache.set(fullName, res.ok ? { language: res.data.language, stars: res.data.stargazers_count, archived: res.data.archived, description: res.data.description } : null);
  }
  return repoCache.get(fullName);
}

const out = { checkedAt: new Date().toISOString(), since, companies: {} };
for (const c of db.companies.filter((x) => x.github)) {
  const org = c.github.org;
  const q = [`org:${org}`, "is:issue", "is:open", "no:assignee", "archived:false", "-linked:pr", `label:${LABELS.map((l) => `"${l}"`).join(",")}`, `updated:>=${since}`].join(" ");
  const res = await gh(`/search/issues?q=${encodeURIComponent(q)}&sort=updated&order=desc&per_page=60`, { gapMs: token ? 2200 : 7000 });
  if (!res.ok) {
    console.log(`${c.name.padEnd(20)} search failed (${res.status})`);
    out.companies[c.name] = { org, ok: false, issues: [] };
    continue;
  }
  const issues = [];
  for (const it of res.data.items ?? []) {
    if (it.pull_request) continue;
    const repo = it.repository_url.split("/repos/")[1];
    const info = await repoInfo(repo);
    if (!info || info.archived) continue;
    const labels = (it.labels ?? []).map((l) => (typeof l === "string" ? l : l.name)).filter(Boolean);
    const goodFirst = labels.some((l) => GOOD_FIRST.test(l));
    const ageDays = Math.round((Date.now() - Date.parse(it.updated_at)) / 86400_000);
    const labelScore = Math.max(0, ...labels.map((l) => LABEL_SCORE.find(([re]) => re.test(l))?.[1] ?? 0));
    const score = labelScore + (it.comments <= 2 ? 1.5 : it.comments <= 5 ? 0.5 : 0) + (ageDays <= 60 ? 1 : ageDays <= 180 ? 0.5 : 0) + Math.min(2, Math.log10((info.stars ?? 0) + 1) / 2);
    issues.push({
      repo,
      number: it.number,
      title: it.title.trim().slice(0, 140),
      url: it.html_url,
      labels: labels.slice(0, 5),
      goodFirst,
      language: info.language ?? null,
      comments: it.comments,
      updatedAt: it.updated_at,
      score: Math.round(score * 100) / 100,
    });
  }
  issues.sort((a, b) => b.score - a.score);
  out.companies[c.name] = { org, ok: true, total: res.data.total_count, issues: issues.slice(0, 8) };
  console.log(`${c.name.padEnd(20)} ${String(res.data.total_count).padStart(4)} found · kept ${Math.min(8, issues.length)}${issues[0] ? ` · e.g. ${issues[0].repo}#${issues[0].number} ${issues[0].title.slice(0, 50)}` : ""}`);
}

await writeJson("data/raw/starter-issues.json", out);
const withIssues = Object.values(out.companies).filter((c) => c.issues.length).length;
console.log(`\n${withIssues} of ${Object.keys(out.companies).length} orgs have open starter issues; ${Object.values(out.companies).reduce((s, c) => s + c.issues.length, 0)} kept.`);
