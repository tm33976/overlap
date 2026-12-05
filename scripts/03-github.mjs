// Step 3: public engineering footprint from the GitHub REST API.
// Finds each company's org (accepted only when the org's website matches the
// company domain), then summarises languages and notable public repos.
// Uses GITHUB_TOKEN from the environment if set (e.g. `gh auth token`) for
// higher rate limits; works without it, just slower. No user emails are read.
//   in:  data/research/*.json, data/seed/shortlist.json
//   out: data/raw/github.json
import { readdir } from "node:fs/promises";
import { fetchCached, readJson, writeJson } from "./lib/net.mjs";

const token = process.env.GITHUB_TOKEN;
const headers = { Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", ...(token ? { Authorization: `Bearer ${token}` } : {}) };
const gh = (path, opts = {}) => fetchCached(`https://api.github.com${path}`, { headers, gapMs: token ? 800 : 6500, ...opts });

const hostOf = (url) => {
  try {
    return new URL(url.startsWith("http") ? url : `https://${url}`).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "";
  }
};
const sameSite = (a, b) => a && b && (a === b || a.endsWith("." + b) || b.endsWith("." + a));

const companies = new Map();
for (const c of (await readJson("data/seed/shortlist.json")).companies) companies.set(c.name, { name: c.name, domains: new Set([c.domain]) });
for (const file of await readdir("data/research")) {
  if (!file.endsWith(".json")) continue;
  for (const c of (await readJson(`data/research/${file}`)).companies) {
    const entry = companies.get(c.name) ?? { name: c.name, domains: new Set() };
    if (c.website) entry.domains.add(hostOf(c.website));
    if (c.emailDomain) entry.domains.add(c.emailDomain.toLowerCase());
    companies.set(c.name, entry);
  }
}

const curation = await readJson("data/curation.json", {});
const manualOrgs = curation.githubOrgs ?? {};
const rejected = new Set(curation.rejectGithubOrgs ?? []);

async function findOrg(company) {
  if (manualOrgs[company.name]) {
    const res = await gh(`/orgs/${manualOrgs[company.name]}`);
    return res.ok ? { ...res.data, verifiedBy: "manual" } : null;
  }
  const slug = company.name.toLowerCase().replace(/[^a-z0-9]+/g, "");
  const domainSlug = [...company.domains][0]?.split(".")[0];
  const guesses = [...new Set([slug, domainSlug, `${slug}hq`, `${slug}labs`, `${slug}-ai`, `${slug}ai`, `${slug}org`, `${slug}io`, `${slug}tech`, `${slug}-tech`, `get${slug}`, `make${slug}`].filter(Boolean))];
  const candidates = new Set(guesses);
  const search = await gh(`/search/users?q=${encodeURIComponent(company.name)}+type:org&per_page=8`, { gapMs: token ? 2200 : 7000 });
  for (const item of search.data?.items ?? []) candidates.add(item.login);
  for (const login of candidates) {
    if (rejected.has(login)) continue;
    const res = await gh(`/orgs/${login}`);
    if (!res.ok) continue;
    const blog = hostOf(res.data.blog ?? "");
    if ([...company.domains].some((d) => sameSite(blog, d))) return { ...res.data, verifiedBy: "website" };
  }
  return null;
}

const out = {};
for (const company of companies.values()) {
  const org = await findOrg(company);
  if (!org) {
    out[company.name] = null;
    console.log(`${company.name.padEnd(20)} no verified GitHub org`);
    continue;
  }
  const reposRes = await gh(`/orgs/${org.login}/repos?per_page=100&type=public&sort=pushed`);
  const repos = (reposRes.data ?? []).filter((r) => !r.fork && !r.archived);
  const twoYearsAgo = Date.now() - 2 * 365 * 24 * 3600_000;
  const active = repos.filter((r) => new Date(r.pushed_at).getTime() > twoYearsAgo);
  const langWeight = new Map();
  for (const r of active) {
    if (!r.language) continue;
    langWeight.set(r.language, (langWeight.get(r.language) ?? 0) + 1 + Math.log10(1 + r.stargazers_count));
  }
  const languages = [...langWeight.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([l]) => l);
  const topRepos = [...repos]
    .sort((a, b) => b.stargazers_count - a.stargazers_count)
    .slice(0, 4)
    .map((r) => ({ name: r.name, url: r.html_url, stars: r.stargazers_count, description: r.description, language: r.language, pushedAt: r.pushed_at }));
  out[company.name] = {
    org: org.login,
    url: org.html_url,
    verifiedBy: org.verifiedBy,
    publicRepos: org.public_repos,
    activeRepos: active.length,
    totalStars: repos.reduce((s, r) => s + r.stargazers_count, 0),
    languages,
    topRepos,
    lastPush: repos[0]?.pushed_at ?? null,
  };
  console.log(`${company.name.padEnd(20)} ${org.login.padEnd(18)} repos=${String(active.length).padStart(3)} stars=${out[company.name].totalStars} langs=${languages.join(",")}`);
}
await writeJson("data/raw/github.json", { fetchedAt: new Date().toISOString(), orgs: out });
