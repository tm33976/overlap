// Step 4: merge research, email intelligence, GitHub and manual curation into
// the database the app ships with.
//   in:  data/research/*.json, data/raw/email-intel.json, data/raw/github.json,
//        data/raw/smtp-results.json (optional), data/curation.json, data/seed/shortlist.json
//   out: src/data/db.json and public/db.json
import { readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { readJson, writeJson } from "./lib/net.mjs";
import { DEFAULT_PRIORS, PATTERNS, bestCandidate, rankCandidates } from "../src/lib/email/patterns.ts";
import { LANGUAGE_TO_SKILL, SECTORS, companyDisplay, companyKey, findSectors, resolvePlace, resolveSchool } from "../src/lib/normalize.ts";

const slug = (s) => s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const unique = (list) => [...new Set(list.filter(Boolean))];
const hostOf = (url) => {
  try {
    return new URL(url.startsWith("http") ? url : `https://${url}`).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "";
  }
};
const fmt = (n) => (n >= 1000 ? `${Math.round(n / 100) / 10}k` : String(n));

const shortlist = await readJson("data/seed/shortlist.json");
const sectorOf = new Map(shortlist.companies.map((c) => [c.name, c.sector]));
const intel = (await readJson("data/raw/email-intel.json")).domains;
const github = (await readJson("data/raw/github.json", { orgs: {} })).orgs;
const smtp = await readJson("data/raw/smtp-results.json", { results: {}, catchAll: {} });
const curation = await readJson("data/curation.json", {});
const publishedByFounder = (await readJson("data/raw/founder-sites.json", { published: {} })).published;

const research = [];
for (const file of (await readdir("data/research")).sort()) {
  if (file.endsWith(".json")) research.push(...(await readJson(`data/research/${file}`)).companies);
}

// Calibrate pattern priors: defaults act as 20 pseudo-observations, then every
// domain whose format was learned from a named, published address adds one.
const observed = {};
const publishedPatternByDomain = {};
for (const p of Object.values(publishedByFounder)) {
  const domain = p.address.split("@")[1];
  publishedPatternByDomain[domain] ??= p.patterns[0];
}
for (const [domain, d] of Object.entries(intel)) {
  const pattern = publishedPatternByDomain[domain] ?? (d.patternBasis === "named" ? d.inferredPattern : null);
  if (pattern) observed[pattern] = (observed[pattern] ?? 0) + 1;
}
const priors = {};
let priorTotal = 0;
for (const p of PATTERNS) {
  priors[p.id] = DEFAULT_PRIORS[p.id] * 20 + (observed[p.id] ?? 0);
  priorTotal += priors[p.id];
}
for (const id of Object.keys(priors)) priors[id] = Math.round((priors[id] / priorTotal) * 1000) / 1000;

const NOISE_LANGS = new Set(["Go Template", "MDX", "Handlebars", "AL", "Nix", "Smarty", "Mustache", "Jinja", "Dockerfile", "Makefile", "Procfile"]);

const companies = [];
const people = [];

for (const r of research) {
  const id = slug(r.name);
  const domain = hostOf(r.website);
  const emailDomain = (r.emailDomain || domain).toLowerCase().replace(/^www\./, "");
  const di = intel[emailDomain] ?? intel[domain] ?? null;
  const gh = github[r.name] ?? null;
  const sector = sectorOf.get(r.name) ?? findSectors(r.oneLiner)[0] ?? "saas";
  const sectors = unique([sector, ...findSectors(r.oneLiner)]).slice(0, 4);
  const place = resolvePlace(r.hq);
  const langs = (gh?.languages ?? []).filter((l) => !NOISE_LANGS.has(l));
  const techStack = unique(langs.map((l) => LANGUAGE_TO_SKILL[l] ?? l)).filter((s) => !["HTML/CSS", "Linux", "Docker"].includes(s));
  const catchAll = smtp.catchAll?.[emailDomain] ?? null;

  const publishedPattern = publishedPatternByDomain[emailDomain] ?? null;
  const patternBasis = publishedPattern ? "published" : di?.patternBasis ?? null;
  const evidence = {
    acceptsMail: di?.acceptsMail ?? false,
    pattern: publishedPattern ?? di?.inferredPattern ?? null,
    patternSupport: publishedPattern ? 2 : di?.patternSupport ?? 0,
    catchAll,
  };
  const published = {};
  for (const f of r.founders ?? []) {
    const hit = publishedByFounder[`${r.name}::${f.name}`];
    if (hit) published[hit.address] = hit.page;
  }

  const founders = [];
  for (const f of r.founders ?? []) {
    const pid = slug(`${f.name}-${r.name}`);
    const education = (f.education ?? []).map((e) => {
      const s = resolveSchool(e.school);
      return {
        school: s?.name ?? e.school,
        schoolId: s?.id ?? null,
        group: s?.group ?? null,
        degree: e.degree ?? null,
        field: e.field ?? null,
        endYear: e.endYear ? Number(e.endYear) : null,
        source: e.source,
      };
    });
    const experience = (f.experience ?? []).map((x) => ({
      company: companyDisplay(x.company),
      companyKey: companyKey(x.company),
      role: x.role ?? null,
      source: x.source,
    }));
    const hometown = f.hometown?.place
      ? { place: f.hometown.place, state: resolvePlace(f.hometown.place).state, source: f.hometown.source }
      : null;
    const candidates = rankCandidates(f.name, emailDomain, evidence, priors, smtp.results ?? {}, published).slice(0, 5);
    // Research records an unconfirmed role as null; such founders are shown
    // but never recommended.
    const status = f.currentlyAtCompany === true ? "current" : f.currentlyAtCompany === false ? "former" : "unverified";
    const person = {
      id: pid,
      name: f.name,
      firstName: f.name.split(/\s+/)[0],
      role: f.role,
      companyId: id,
      technical: Boolean(f.technical),
      status,
      current: status === "current",
      location: f.location ?? null,
      education,
      experience,
      hometown,
      facts: (f.facts ?? []).filter((x) => x.text && x.source),
      links: { website: f.links?.website ?? null, x: f.links?.x ?? null, github: f.links?.github ?? null },
      email: { candidates, best: bestCandidate(candidates) },
    };
    founders.push(person);
    people.push(person);
  }

  const reasons = [];
  let score = 0;
  if (["ai", "devtools", "saas", "fintech"].includes(sector)) {
    score += 2;
    reasons.push(`Engineering-led product (${SECTORS[sector]})`);
  } else {
    score += 1;
    reasons.push(`Hard ${SECTORS[sector].toLowerCase()} problems with a tech core`);
  }
  if (gh && gh.totalStars >= 10000) {
    score += 2;
    reasons.push(`Big open-source footprint: ${fmt(gh.totalStars)} GitHub stars`);
  } else if (gh && gh.activeRepos >= 5) {
    score += 1;
    reasons.push(`${gh.activeRepos} actively maintained public repos`);
  }
  const techFounder = founders.find((p) => p.current && p.technical);
  if (techFounder) {
    score += 1;
    reasons.push(`Technical co-founder still in the company (${techFounder.name})`);
  }
  if (r.founded && r.founded >= 2019) {
    score += 1;
    reasons.push(`Young company (founded ${r.founded}), so more ownership per engineer`);
  }
  const currentFounders = founders.filter((p) => p.current).length;
  const excludedReason = curation.excludeFromRecommendations?.[r.name] ?? (currentFounders === 0 ? "No founder is still at the company." : null);

  companies.push({
    id,
    name: r.name,
    website: r.website,
    domain,
    emailDomain,
    oneLiner: r.oneLiner,
    sector,
    sectors,
    hq: r.hq,
    city: place.city,
    globalHq: r.globalHq ?? null,
    founded: r.founded ?? null,
    status: r.status ?? "private",
    stage: r.stage ?? null,
    headcount: r.headcount ?? null,
    notes: r.notes ?? null,
    techStack,
    github: gh
      ? {
          org: gh.org,
          url: gh.url,
          verifiedBy: gh.verifiedBy ?? "website",
          activeRepos: gh.activeRepos,
          totalStars: gh.totalStars,
          languages: langs,
          topRepos: gh.topRepos
            .filter((t) => t.stars > 0)
            .slice(0, 3)
            .map(({ name, url, stars, description, language }) => ({ name, url, stars, description, language })),
        }
      : null,
    emailIntel: {
      domain: emailDomain,
      provider: di?.provider ?? "Unknown",
      mx: (di?.mx ?? []).slice(0, 3),
      acceptsMail: di?.acceptsMail ?? false,
      spf: di?.spf ?? false,
      dmarc: di?.dmarc ?? null,
      pattern: evidence.pattern,
      patternBasis,
      patternSupport: evidence.patternSupport,
      evidence: (di?.patternEvidence ?? []).filter((e) => e.patterns?.length).map((e) => ({ masked: e.masked, patterns: e.patterns, page: e.page })),
      roleAddresses: (di?.roleAddresses ?? []).slice(0, 4),
      pagesChecked: di?.pagesFetched?.length ?? 0,
      robotsBlocked: di?.robotsBlocked?.length ?? 0,
      obfuscatedPages: di?.obfuscatedPages ?? 0,
      catchAll,
      smtpChecked: catchAll !== null,
      checkedAt: di?.checkedAt ?? null,
    },
    fit: { score, reasons },
    recommendable: !excludedReason,
    excludedReason,
    sources: (r.sources ?? []).map((s) => ({ url: s.url, title: s.title, supports: s.supports })),
  });
}

companies.sort((a, b) => a.name.localeCompare(b.name));

const allSources = new Set();
for (const c of companies) c.sources.forEach((s) => allSources.add(s.url));
for (const p of people) {
  [...p.education, ...p.experience, ...p.facts].forEach((x) => allSources.add(x.source));
  if (p.hometown) allSources.add(p.hometown.source);
}

const statusCounts = { published: 0, verified: 0, likely: 0, guess: 0, risky: 0, invalid: 0 };
for (const p of people) {
  const s = p.email.best?.status ?? "invalid";
  statusCounts[s]++;
}
const providers = {};
for (const c of companies) providers[c.emailIntel.provider] = (providers[c.emailIntel.provider] ?? 0) + 1;

const db = {
  version: "1.0.0",
  generatedAt: new Date().toISOString(),
  companies,
  people,
  stats: {
    companies: companies.length,
    recommendable: companies.filter((c) => c.recommendable).length,
    people: people.length,
    currentFounders: people.filter((p) => p.current).length,
    facts: people.reduce((s, p) => s + p.facts.length + p.education.length + p.experience.length, 0),
    sources: allSources.size,
    withEducation: people.filter((p) => p.education.length).length,
    withExperience: people.filter((p) => p.experience.length).length,
    domainsAcceptingMail: companies.filter((c) => c.emailIntel.acceptsMail).length,
    providers,
    patternsFound: companies.filter((c) => c.emailIntel.pattern).length,
    githubOrgs: companies.filter((c) => c.github).length,
  },
  emailStats: { priors, observed, statusCounts },
};

await writeJson("src/data/db.json", db);
await writeFile(path.resolve("public/db.json"), JSON.stringify(db));
console.log(JSON.stringify(db.stats, null, 2));
console.log("email status of best guess per founder:", statusCounts);
console.log("calibrated priors:", priors);
