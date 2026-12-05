// Step 2: domain-level email intelligence for every shortlisted company.
//   - DNS: MX (does the domain take mail, and who hosts it), SPF, DMARC.
//   - Public pages allowed by robots.txt (contact, privacy, grievance officer
//     notices, security.txt, ...): published addresses reveal the company's
//     address format, e.g. "Grievance Officer: Asha Rao, asha.rao@x.com" -> first.last.
//   Addresses hidden behind obfuscation (e.g. Cloudflare email protection) are
//   treated as "do not harvest" and skipped on purpose.
//   in:  data/seed/shortlist.json (+ data/research/*.json email domains when present)
//   out: data/raw/email-intel.json
import dns from "node:dns/promises";
import { readdir } from "node:fs/promises";
import { fetchCached, readJson, writeJson } from "./lib/net.mjs";
import { loadRobots } from "./lib/robots.mjs";
import { isRoleAddress, matchPatterns } from "../src/lib/email/patterns.ts";

const PATHS = [
  "/", "/contact", "/contact-us", "/about", "/about-us", "/company", "/team", "/privacy", "/privacy-policy",
  "/terms", "/terms-of-service", "/terms-and-conditions", "/grievance", "/grievance-redressal", "/legal", "/careers",
  "/security", "/.well-known/security.txt",
];
const LINK_HINT = /(about|team|contact|privacy|grievance|legal|terms|careers|company|leadership|security|policy)/i;
const EMAIL_RE = /[a-z0-9][a-z0-9._%+-]{0,63}@[a-z0-9][a-z0-9.-]*\.[a-z]{2,24}/gi;
const NAME_RE = /\b(?:Mr\.?|Ms\.?|Mrs\.?|Dr\.?)?\s*([A-Z][a-z]+(?:\s+[A-Z]\.?)?(?:\s+[A-Z][a-z]+){1,2})\b/g;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function providerOf(hosts) {
  const h = hosts.join(" ").toLowerCase();
  if (/(^|\.)google(mail)?\.com|aspmx/.test(h)) return "Google Workspace";
  if (/outlook\.com|protection\.outlook/.test(h)) return "Microsoft 365";
  if (/zoho\./.test(h)) return "Zoho Mail";
  if (/pphosted|ppe-hosted|proofpoint/.test(h)) return "Proofpoint gateway";
  if (/mimecast/.test(h)) return "Mimecast gateway";
  if (/barracuda/.test(h)) return "Barracuda gateway";
  if (/amazonaws|awsapps/.test(h)) return "Amazon";
  if (/secureserver/.test(h)) return "GoDaddy";
  if (/rediffmail/.test(h)) return "Rediffmail Pro";
  if (/titan\.email/.test(h)) return "Titan";
  if (/hostinger/.test(h)) return "Hostinger";
  if (!hosts.length) return "None";
  return "Other";
}

async function dnsIntel(domain) {
  const out = { mx: [], provider: "None", acceptsMail: false, spf: false, dmarc: null };
  try {
    const mx = await dns.resolveMx(domain);
    out.mx = mx.sort((a, b) => a.priority - b.priority).map((r) => r.exchange.toLowerCase());
  } catch {
    // no MX
  }
  out.provider = providerOf(out.mx);
  out.acceptsMail = out.mx.length > 0 && !(out.mx.length === 1 && out.mx[0] === "");
  try {
    const txt = (await dns.resolveTxt(domain)).map((p) => p.join(""));
    out.spf = txt.some((t) => t.toLowerCase().startsWith("v=spf1"));
  } catch {
    // no TXT
  }
  try {
    const txt = (await dns.resolveTxt(`_dmarc.${domain}`)).map((p) => p.join(""));
    const rec = txt.find((t) => t.toLowerCase().startsWith("v=dmarc1"));
    if (rec) out.dmarc = (rec.match(/;\s*p=([a-z]+)/i)?.[1] ?? "none").toLowerCase();
  } catch {
    // no DMARC
  }
  return out;
}

function htmlToText(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|h\d|tr|section)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#64;|&commat;/g, "@")
    .replace(/[ \t]+/g, " ");
}

function deobfuscate(text) {
  return text
    .replace(/\\u00(3c|3e|26|22|27)/gi, " ")
    .replace(/\\u0040/gi, "@")
    .replace(/%(20|3c|3e|22|27|3a)/gi, " ")
    .replace(/%40/gi, "@")
    .replace(/\s*[[(]\s*at\s*[\])]\s*/gi, "@")
    .replace(/\s*[[(]\s*dot\s*[\])]\s*/gi, ".");
}

// Words that show a "name" next to an address is really an org, place or
// legal phrase ("Grievance Officer", "Research Park Chennai").
const NOT_NAME = new Set(
  ("grievance officer whistleblower policy privacy data protection research park chennai bengaluru bangalore mumbai " +
    "delhi pune hyderabad gurugram gurgaon noida kolkata india private limited pvt ltd technologies technology solutions " +
    "labs inc llp floor road street nagar building tower contact email phone address team support customer care terms " +
    "conditions service services company act rules section information nodal compliance appellate committee head " +
    "manager director chief executive officer legal security report reporting escalation escalations level redressal " +
    "consumer user users partner partners sales hiring careers office registered corporate head cell desk unit " +
    "department platform app application website group the and for of in").split(" "),
);
const ROLEISH = /(grievance|nodal|officer|escalat|complian|support|help|care|privacy|security|legal|career|jobs|recruit|hiring|talent|info|contact|press|media|partner|sales|billing|invest|dpo|abuse|admin|team|hello|feedback|report|refund|kyc|account|service|query|request|dispute|claim|fraud|risk|ops|whistle|ethic|vendor|procure|finance|payroll|alliance|events|marketing|growth|brand|design|product|research|engineer|devrel|community|ir$|^hr|bangalore|bengaluru|mumbai|delhi|chennai|pune|hyderabad|gurugram|noida|india|^us$|^uk$|^sg$)/;

// "Ankit Nayan Email" -> "Ankit Nayan"; "Grievance Officer" -> null.
function personName(phrase) {
  const tokens = phrase.replace(/\./g, "").split(/\s+/);
  while (tokens.length && NOT_NAME.has(tokens[0].toLowerCase())) tokens.shift();
  while (tokens.length && NOT_NAME.has(tokens[tokens.length - 1].toLowerCase())) tokens.pop();
  if (tokens.length < 2 || tokens.some((t) => NOT_NAME.has(t.toLowerCase()))) return null;
  return tokens.join(" ");
}

function mask(email) {
  const [local, domain] = email.split("@");
  const m = local.replace(/[a-z0-9]+/gi, (t) => t[0] + "*".repeat(Math.max(1, t.length - 1)));
  return `${m}@${domain}`;
}

function sameOrg(emailDomain, domain) {
  const base = domain.split(".").slice(-2).join(".");
  return emailDomain === domain || emailDomain.endsWith("." + domain) || emailDomain.split(".").slice(-2).join(".") === base;
}

async function crawl(domain) {
  const origin = `https://${domain}`;
  const robots = await loadRobots(origin);
  const queue = [...PATHS];
  const seen = new Set();
  const pages = [];
  const blocked = [];
  while (queue.length && pages.length < 22) {
    const p = queue.shift();
    if (seen.has(p)) continue;
    seen.add(p);
    if (!robots.allowed(p)) {
      blocked.push(p);
      continue;
    }
    const res = await fetchCached(origin + p, { as: "text", gapMs: 1000, timeoutMs: 15000, retries: 1 });
    if (!res.ok || typeof res.data !== "string") continue;
    const finalUrl = res.url;
    pages.push({ url: finalUrl, html: res.data });
    if (p === "/") {
      for (const m of res.data.matchAll(/href=["']([^"'#?]+)["']/gi)) {
        let href = m[1];
        try {
          const u = new URL(href, finalUrl);
          if (!sameOrg(u.hostname.replace(/^www\./, ""), domain)) continue;
          href = u.pathname.replace(/\/$/, "") || "/";
        } catch {
          continue;
        }
        if (LINK_HINT.test(href) && !seen.has(href) && queue.length < 40) queue.push(href);
      }
    }
  }
  return { pages, blocked, robotsFound: robots.found };
}

function extract(pages, domain) {
  const found = new Map();
  let obfuscated = 0;
  for (const { url, html } of pages) {
    if (/data-cfemail|email-protection/i.test(html)) obfuscated++;
    const text = deobfuscate(htmlToText(html));
    const hay = [text, deobfuscate(html.replace(/mailto:/gi, " "))];
    for (const source of hay) {
      for (const m of source.matchAll(EMAIL_RE)) {
        const email = m[0].toLowerCase().replace(/\.+$/, "");
        const [local, emailDomain] = email.split("@");
        if (!emailDomain || !sameOrg(emailDomain, domain)) continue;
        if (/\.(png|jpe?g|gif|svg|webp|css|js)$/.test(email)) continue;
        if (/^\d|^(u00|x)/.test(local)) continue;
        const prior = found.get(email);
        if (prior && (prior.name || prior.kind === "role" || source !== text)) continue;
        const role = isRoleAddress(local) || ROLEISH.test(local);
        const entry = { email, local, emailDomain, kind: role ? "role" : "personal", page: url, name: null, patterns: [] };
        if (!role && source === text) {
          const start = Math.max(0, m.index - 220);
          const windowText = text.slice(start, m.index + email.length + 220);
          for (const nm of windowText.matchAll(NAME_RE)) {
            const name = personName(nm[1].replace(/\s+/g, " ").trim());
            if (!name) continue;
            // A lone token equal to someone's surname is too often a coincidence.
            const pats = matchPatterns(local, name).filter((p) => p !== "last");
            if (pats.length) {
              entry.name = name;
              entry.patterns = pats;
              break;
            }
          }
        }
        found.set(email, entry);
      }
    }
  }
  return { emails: [...found.values()], obfuscatedPages: obfuscated };
}

// Named evidence ("Asha Rao" next to asha.rao@) counts fully. Without a name,
// two or more personal addresses sharing a separator shape (x.y@, x_y@) are
// weaker evidence for {first}.{last} / {first}_{last}.
function inferPattern(emails) {
  const votes = new Map();
  let named = 0;
  for (const e of emails) {
    if (e.kind !== "personal" || !e.patterns.length) continue;
    named++;
    for (const p of e.patterns) votes.set(p, (votes.get(p) ?? 0) + 1 / e.patterns.length);
  }
  const ranked = [...votes.entries()].sort((a, b) => b[1] - a[1]);
  if (ranked.length) return { pattern: ranked[0][0], support: Math.round(ranked[0][1] * 100) / 100, basis: "named" };

  const shapes = new Map();
  for (const e of emails) {
    if (e.kind !== "personal") continue;
    const shape = /^[a-z]{2,}\.[a-z]{2,}$/.test(e.local) ? "first.last" : /^[a-z]{2,}_[a-z]{2,}$/.test(e.local) ? "first_last" : null;
    if (shape) shapes.set(shape, (shapes.get(shape) ?? 0) + 1);
  }
  const best = [...shapes.entries()].sort((a, b) => b[1] - a[1])[0];
  if (best && best[1] >= 2 && named === 0) return { pattern: best[0], support: 0.5, basis: "shape" };
  return { pattern: null, support: 0, basis: null };
}

async function domainsToCheck() {
  const shortlist = await readJson("data/seed/shortlist.json");
  const map = new Map(shortlist.companies.map((c) => [c.name, new Set([c.domain])]));
  try {
    for (const file of await readdir("data/research")) {
      if (!file.endsWith(".json")) continue;
      const batch = await readJson(`data/research/${file}`);
      for (const c of batch.companies ?? []) {
        const set = map.get(c.name) ?? new Set();
        if (c.emailDomain) set.add(c.emailDomain.replace(/^www\./, "").toLowerCase());
        if (c.website) set.add(new URL(c.website).hostname.replace(/^www\./, "").toLowerCase());
        map.set(c.name, set);
      }
    }
  } catch {
    // research not ready yet
  }
  return map;
}

const companies = await domainsToCheck();
const allDomains = [...new Set([...companies.values()].flatMap((s) => [...s]))];
const existing = await readJson("data/raw/email-intel.json", { domains: {} });
const results = { ...existing.domains };

const pool = 6;
let cursor = 0;
async function worker() {
  while (cursor < allDomains.length) {
    const domain = allDomains[cursor++];
    if (results[domain]?.version === 4) continue;
    const d = await dnsIntel(domain);
    const { pages, blocked, robotsFound } = await crawl(domain);
    const { emails, obfuscatedPages } = extract(pages, domain);
    const inferred = inferPattern(emails);
    results[domain] = {
      version: 4,
      checkedAt: new Date().toISOString(),
      ...d,
      robotsFound,
      robotsBlocked: blocked,
      pagesFetched: pages.map((p) => p.url),
      obfuscatedPages,
      roleAddresses: emails.filter((e) => e.kind === "role").map((e) => ({ email: e.email, page: e.page })),
      patternEvidence: emails
        .filter((e) => e.kind === "personal")
        .map((e) => ({ masked: mask(e.email), localShape: e.local.replace(/[a-z]/g, "a").replace(/a+/g, "a"), nameInitials: e.name ? e.name.split(/\s+/).map((t) => t[0]).join("") : null, patterns: e.patterns, page: e.page })),
      inferredPattern: inferred.pattern,
      patternSupport: inferred.support,
      patternBasis: inferred.basis,
    };
    console.log(`${domain.padEnd(20)} mx=${d.provider.padEnd(18)} pages=${String(pages.length).padStart(2)} role=${results[domain].roleAddresses.length} personal=${results[domain].patternEvidence.length} pattern=${inferred.pattern ?? "-"}`);
    await sleep(200);
  }
}
await Promise.all(Array.from({ length: pool }, worker));
await writeJson("data/raw/email-intel.json", { generatedAt: new Date().toISOString(), domains: results });
const vals = Object.values(results);
console.log(`\n${vals.length} domains: ${vals.filter((v) => v.acceptsMail).length} accept mail, ${vals.filter((v) => v.inferredPattern).length} with a published-address pattern`);
