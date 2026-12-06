// Step 7: re-check every address the web-research pass reported. The page is
// fetched again (robots.txt permitting) and the exact address must appear on
// it; anything that cannot be re-confirmed is listed but never used.
//   in:  data/raw/web-evidence-*.json, src/data/db.json (people, domains)
//   out: data/raw/web-evidence.json
import { readdir } from "node:fs/promises";
import { extractText } from "unpdf";
import { USER_AGENT, fetchCached, readJson, writeJson } from "./lib/net.mjs";
import { loadRobots } from "./lib/robots.mjs";
import { isRoleAddress, matchPatterns } from "../src/lib/email/patterns.ts";

// Listings that print an address without saying where it came from: they can
// hint at a domain's format but never count as the founder publishing it.
const AGGREGATOR = /(^|\.)(vcnewsdaily\.com|zoominfo\.com|rocketreach\.co|apollo\.io|signalhire\.com|contactout\.com|lusha\.com|leadiq\.com|datanyze\.com)$/;
// Mirrors of Ministry of Corporate Affairs filings: the company registered
// the address itself, so it counts as published by the company.
const REGISTRY = /(^|\.)(indiafilings\.com|companydetails\.in|insiderbiz\.in|zaubacorp\.com|tofler\.in|thecompanycheck\.com|falconebiz\.com)$/;

const db = await readJson("src/data/db.json");
const curation = await readJson("data/curation.json", {});
const companyById = new Map(db.companies.map((c) => [c.id, c]));
const norm = (s) => s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z]+/g, " ").trim();
const people = db.people.map((p) => ({ ...p, key: norm(p.name), company: companyById.get(p.companyId) }));
const ownedDomains = (company) => [company.emailDomain, company.domain, ...(curation.altMailDomains?.[company.name]?.domains ?? [])].filter(Boolean);

// The page must name the founder, not just show an address that starts with
// their first name: a registry entry for "mohit@" proves nothing about which
// Mohit. Addresses are removed first so the address itself cannot count.
function namesFounder(text, person) {
  const plain = ` ${norm(text.replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, " "))} `;
  return [person.name, ...(curation.founderAliases?.[person.name] ?? [])].some((name) => {
    const tokens = norm(name).split(" ").filter((t) => t.length > 1);
    if (plain.includes(` ${tokens.join(" ")} `)) return true;
    const last = tokens.at(-1);
    return tokens.length > 1 && last.length >= 3 && plain.includes(` ${last} `);
  });
}

function findPerson(name, company) {
  const byName = people.filter((p) => p.key === norm(name));
  if (byName.length === 1) return byName[0];
  return byName.find((p) => norm(p.company.name) === norm(company)) ?? null;
}

const decode = (s) =>
  s
    .replace(/&#0*64;|&#x0*40;|&commat;/gi, "@")
    .replace(/%40/g, "@")
    .replace(/&#0*46;|&#x0*2e;|&period;/gi, ".")
    .toLowerCase();

const pageCache = new Map();
async function pageText(url) {
  if (pageCache.has(url)) return pageCache.get(url);
  const result = await (async () => {
    let u;
    try {
      u = new URL(url);
    } catch {
      return { state: "bad-url" };
    }
    const robots = await loadRobots(u.origin);
    if (!robots.allowed(u.pathname + u.search)) return { state: "robots" };
    const res = await fetchCached(url, { as: "text", gapMs: 1200, timeoutMs: 25000, retries: 1, headers: { Accept: "text/html,application/xhtml+xml,application/pdf;q=0.9,*/*;q=0.8" } });
    if (!res.ok) return { state: "fetch-failed", status: res.status };
    if (/pdf/i.test(res.contentType)) {
      try {
        const raw = await fetch(url, { headers: { "User-Agent": USER_AGENT }, signal: AbortSignal.timeout(30000) });
        const { text } = await extractText(new Uint8Array(await raw.arrayBuffer()), { mergePages: true });
        return { state: "ok", text: decode(text) };
      } catch (error) {
        return { state: "pdf-failed", error: String(error?.message ?? error) };
      }
    }
    return { state: "ok", text: decode(String(res.data ?? "")) };
  })();
  pageCache.set(url, result);
  return result;
}

async function recheck(url, address, person) {
  const page = await pageText(url);
  if (page.state !== "ok") return page.state;
  if (!page.text.includes(address.toLowerCase())) return "absent";
  return !person || namesFounder(page.text, person) ? "found" : "unnamed";
}

const KNOWN_HOSTS = {
  "arxiv.org": "arXiv paper (author block)",
  "inspace.gov.in": "IN-SPACe filing (India's space regulator)",
  "ttabvue.uspto.gov": "USPTO trademark filing",
  "play.google.com": "Google Play developer contact",
  "apps.apple.com": "App Store developer contact",
  "fcc.report": "FCC filing",
};

function sourceLabel(host, company) {
  if (REGISTRY.test(host)) return `MCA company filing (via ${host})`;
  const domains = [company?.domain, company?.emailDomain].filter(Boolean);
  if (domains.some((d) => host === d || host.endsWith(`.${d}`))) return `${company.name}'s own site`;
  return KNOWN_HOSTS[host] ?? host;
}

const batches = (await readdir("data/raw")).filter((f) => /^web-evidence-\d+\.json$/.test(f)).sort();
const hits = [];
const formatEvidence = [];
const searched = [];

for (const file of batches) {
  const batch = await readJson(`data/raw/${file}`);
  searched.push(...(batch.searched ?? []));

  // A named founder's own address filed under "format evidence" (because it
  // follows no common format, like lcbisu@) is a hit like any other.
  const founderFormat = (batch.formatEvidence ?? []).filter((f) => f.personName && findPerson(f.personName, f.company ?? "")?.current);
  const candidates = [...(batch.hits ?? []), ...founderFormat.map((f) => ({ ...f, founder: f.personName, company: f.company ?? "" }))];

  for (const h of candidates) {
    const address = h.address.trim().toLowerCase();
    const person = findPerson(h.founder, h.company);
    const host = new URL(h.url).hostname.replace(/^www\./, "");
    const domain = address.split("@")[1];
    const onCompanyDomain = person && ownedDomains(person.company).includes(domain);
    const state = await recheck(h.url, address, person);
    const aggregator = AGGREGATOR.test(host);
    const use = !person || !onCompanyDomain || isRoleAddress(address.split("@")[0]) ? "rejected" : state === "unnamed" || (state === "found" && aggregator) ? "corroboration" : state !== "found" ? "unconfirmed" : "published";
    hits.push({
      personId: person?.id ?? null,
      founder: h.founder,
      address,
      url: h.url,
      host,
      sourceLabel: aggregator ? `${host} listing (source not stated)` : state === "unnamed" ? `${sourceLabel(host, person?.company)}, without naming the founder` : sourceLabel(host, person?.company),
      snippet: h.snippet,
      recheck: state,
      use,
    });
    console.log(`${use.padEnd(13)} ${state.padEnd(12)} ${address.padEnd(36)} ${host}`);
  }

  for (const f of batch.formatEvidence ?? []) {
    if (founderFormat.includes(f)) continue;
    const address = f.address.trim().toLowerCase();
    const [local, domain] = address.split("@");
    const patterns = matchPatterns(local, f.personName ?? "");
    const host = new URL(f.url).hostname.replace(/^www\./, "");
    const state = patterns.length ? await recheck(f.url, address) : "no-pattern";
    formatEvidence.push({ domain, address, personName: f.personName, patterns, url: f.url, host, recheck: state, used: state === "found" && !AGGREGATOR.test(host) });
    console.log(`format        ${state.padEnd(12)} ${address.padEnd(36)} ${patterns.join(",") || "-"}`);
  }
}

const count = (use) => hits.filter((h) => h.use === use).length;
const out = {
  checkedAt: new Date().toISOString(),
  batches: batches.length,
  foundersSearched: searched.length,
  queries: searched.reduce((s, x) => s + (x.queries ?? 0), 0),
  hits,
  formatEvidence,
  counts: { reported: hits.length, published: count("published"), corroboration: count("corroboration"), unconfirmed: count("unconfirmed"), rejected: count("rejected") },
};
await writeJson("data/raw/web-evidence.json", out);
console.log(`\n${out.foundersSearched} founders searched with ${out.queries} queries; hits:`, out.counts);
