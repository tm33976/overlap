// Step 4: merge research, email intelligence, GitHub and manual curation into
// the database the app ships with.
//   in:  data/research/*.json, data/raw/email-intel.json, data/raw/github.json,
//        data/raw/founder-sites.json, data/raw/signals.json, data/raw/web-evidence.json,
//        data/raw/smtp-results.json (all optional), data/curation.json, data/seed/shortlist.json
//   out: src/data/db.json and public/db.json
import { readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { readJson, writeJson } from "./lib/net.mjs";
import { DEFAULT_PRIORS, PATTERNS, bestCandidate, matchPatterns, rankCandidates } from "../src/lib/email/patterns.ts";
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
const founderSites = (await readJson("data/raw/founder-sites.json", { published: {} })).published;
const signals = await readJson("data/raw/signals.json", { founderHits: [], formatEvidence: [], gravatarChecked: 0, gravatarHits: 0, openpgpChecked: 0, openpgpHits: 0 });
const web = await readJson("data/raw/web-evidence.json", { hits: [], formatEvidence: [], foundersSearched: 0, queries: 0 });
const starters = await readJson("data/raw/starter-issues.json", { companies: {} });

const research = [];
for (const file of (await readdir("data/research")).sort()) {
  if (file.endsWith(".json")) research.push(...(await readJson(`data/research/${file}`)).companies);
}

// Direct evidence per founder. published: the address is printed somewhere
// public; confirmed: an independent service proves the mailbox exists.
const nameOf = new Map();
for (const r of research) for (const f of r.founders ?? []) nameOf.set(slug(`${f.name}-${r.name}`), f.name);
const published = {};
const confirmed = {};
const addProof = (bucket, pid, address, proof) => {
  if (!pid || !address) return;
  (bucket[pid] ??= {})[address.toLowerCase()] ??= proof;
};
for (const p of Object.values(founderSites)) addProof(published, slug(`${p.name}-${p.company}`), p.address, { label: `${p.name}'s own site`, url: p.page });
for (const h of web.hits) if (h.use === "published") addProof(published, h.personId, h.address, { label: h.sourceLabel, url: h.url });
for (const h of signals.founderHits) {
  const domain = h.address.split("@")[1];
  if (h.kind === "verified") addProof(confirmed, h.personId, h.address, { label: "A Gravatar account is registered to this exact address, and Gravatar only accepts addresses their owner verified", url: h.url });
  else addProof(published, h.personId, h.address, { label: `${domain}'s own ${h.source} DNS record`, url: `https://dns.google/query?name=_dmarc.${domain}&rr_type=TXT` });
}

// Format evidence per domain. A founder's own address weighs 2, a named staff
// address 1, an unsourced listing 1; the heaviest format wins.
const formatVotes = {};
const vote = (address, name, weight, label, url) => {
  const [local, domain] = address.toLowerCase().split("@");
  const pattern = matchPatterns(local, name)[0];
  if (!pattern) return;
  const votes = (formatVotes[domain] ??= new Map());
  if (!votes.has(address)) votes.set(address, { pattern, weight, label, url });
};
for (const [pid, proofs] of [...Object.entries(confirmed), ...Object.entries(published)]) {
  for (const [address, proof] of Object.entries(proofs)) vote(address, nameOf.get(pid) ?? "", 2, proof.label, proof.url);
}
for (const f of web.formatEvidence) if (f.used) vote(f.address, f.personName, 1, f.host, f.url);
for (const h of web.hits) if (h.use === "corroboration") vote(h.address, h.founder, 1, h.sourceLabel, h.url);

function domainFormat(domain) {
  const votes = formatVotes[domain];
  if (!votes?.size) return null;
  const tally = {};
  for (const v of votes.values()) tally[v.pattern] = (tally[v.pattern] ?? 0) + v.weight;
  const [pattern, weight] = Object.entries(tally).sort((a, b) => b[1] - a[1])[0];
  if (!weight) return null;
  const support = [...votes.values()].filter((v) => v.pattern === pattern);
  return { pattern, support: support.length, sources: support.map(({ label, url }) => ({ label, url })) };
}

// Calibrate pattern priors: defaults act as 20 pseudo-observations, then every
// domain whose format was learned from a named, published address adds one.
const observed = {};
for (const [domain, d] of Object.entries(intel)) {
  const pattern = domainFormat(domain)?.pattern ?? (d.patternBasis === "named" ? d.inferredPattern : null);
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

  const format = domainFormat(emailDomain);
  const patternBasis = format ? "published" : di?.patternBasis ?? null;
  const evidence = {
    acceptsMail: di?.acceptsMail ?? false,
    pattern: format?.pattern ?? di?.inferredPattern ?? null,
    patternSupport: format ? Math.max(format.support, 1) + (di?.inferredPattern === format.pattern ? di.patternSupport ?? 0 : 0) : di?.patternSupport ?? 0,
    catchAll,
    altDomains: curation.altMailDomains?.[r.name]?.domains ?? [],
  };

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
    const candidates = rankCandidates(f.name, emailDomain, evidence, priors, smtp.results ?? {}, published[pid] ?? {}, confirmed[pid] ?? {}).slice(0, 5);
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
          starterIssues: starters.companies?.[r.name]?.issues ?? [],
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
      formatSources: (format?.sources ?? []).slice(0, 4),
      altDomains: evidence.altDomains.length ? { domains: evidence.altDomains, why: curation.altMailDomains[r.name].why } : null,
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

const currentPeople = people.filter((p) => p.current);
const best = { published: 0, verified: 0, likely: 0, guess: 0, risky: 0, invalid: 0 };
for (const p of currentPeople) best[p.email.best?.status ?? "invalid"]++;
const smtpValues = Object.values(smtp.results ?? {});
const distinct = (list) => new Set(list.filter(Boolean)).size;
const emailFunnel = {
  founders: currentPeople.length,
  candidates: currentPeople.reduce((s, p) => s + p.email.candidates.length, 0),
  best,
  methods: [
    { id: "dns", label: "DNS: MX, SPF and DMARC", detail: "Who hosts each company's mail, and whether the domain takes mail at all.", found: companies.filter((c) => c.emailIntel.acceptsMail).length, checked: companies.length, unit: "domains" },
    { id: "pages", label: "The company's own pages", detail: "Named addresses on its site reveal the format; role inboxes are skipped, robots.txt obeyed.", found: companies.filter((c) => intel[c.emailIntel.domain]?.patternBasis === "named").length, checked: companies.length, unit: "domains" },
    { id: "web", label: "Exact-match web search", detail: "Candidate addresses searched in quotes across talks, papers, filings and blogs. A script re-fetches every hit; the address must appear on a page that names the founder.", found: distinct(web.hits.filter((h) => h.use === "published").map((h) => h.personId)), checked: web.foundersSearched, unit: "founders" },
    { id: "founder-sites", label: "Founders' own sites", detail: "Personal homepages linked from bios, checked for a contact address.", found: Object.keys(founderSites).length, checked: 0, unit: "founders" },
    { id: "dns-records", label: "Addresses inside DNS records", detail: "DMARC, TLS-RPT and SOA contacts a company publishes about itself.", found: signals.founderHits.filter((h) => h.kind === "published").length, checked: 0, unit: "founders" },
    { id: "gravatar", label: "Gravatar", detail: "A public avatar tied to the exact address proves the mailbox exists: Gravatar makes owners verify it.", found: signals.gravatarHits, checked: signals.gravatarChecked, unit: "addresses" },
    { id: "openpgp", label: "OpenPGP keyserver", detail: "keys.openpgp.org lists an address only after its owner confirms it.", found: signals.openpgpHits, checked: signals.openpgpChecked, unit: "addresses" },
    {
      id: "smtp",
      label: "SMTP mailbox check",
      detail: "Asks the mail server whether a mailbox exists without sending anything, and spots catch-all domains.",
      found: smtpValues.filter((v) => v === "accepted").length,
      checked: smtpValues.length,
      unit: smtpValues.length ? "addresses" : "not run: port 25 is blocked on home broadband",
    },
  ],
  smtp: {
    ran: smtpValues.length > 0,
    checked: smtpValues.length,
    accepted: smtpValues.filter((v) => v === "accepted").length,
    rejected: smtpValues.filter((v) => v === "rejected").length,
    catchAllDomains: Object.values(smtp.catchAll ?? {}).filter(Boolean).length,
    note: smtp.note ?? "",
  },
};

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
    starterCompanies: companies.filter((c) => c.recommendable && c.github?.starterIssues?.length).length,
    starterIssues: companies.filter((c) => c.recommendable).reduce((s, c) => s + (c.github?.starterIssues?.length ?? 0), 0),
    email: emailFunnel,
  },
  emailStats: { priors, observed, statusCounts },
};

await writeJson("src/data/db.json", db);
await writeFile(path.resolve("public/db.json"), JSON.stringify(db));
console.log(JSON.stringify(db.stats, null, 2));
console.log("email status of best guess per founder:", statusCounts);
console.log("current founders:", best);
console.log("calibrated priors:", priors);
