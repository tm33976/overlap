// Integrity checks on the shipped database. Exits non-zero on any failure.
//   node scripts/check-db.mjs
import { readJson } from "./lib/net.mjs";

const db = await readJson("src/data/db.json");
const failures = [];
const fail = (msg) => failures.push(msg);
const isUrl = (u) => {
  try {
    return ["http:", "https:"].includes(new URL(u).protocol);
  } catch {
    return false;
  }
};

const companyIds = new Set();
for (const c of db.companies) {
  if (companyIds.has(c.id)) fail(`duplicate company id ${c.id}`);
  companyIds.add(c.id);
  if (!isUrl(c.website)) fail(`${c.name}: bad website ${c.website}`);
  if (!c.emailDomain || !c.emailIntel) fail(`${c.name}: missing mail domain or intel`);
  for (const s of c.sources) if (!isUrl(s.url)) fail(`${c.name}: bad source ${s.url}`);
  if (!c.recommendable && !c.excludedReason) fail(`${c.name}: excluded without a reason`);
}

const personIds = new Set();
const addresses = new Map();
for (const p of db.people) {
  if (personIds.has(p.id)) fail(`duplicate person id ${p.id}`);
  personIds.add(p.id);
  if (!companyIds.has(p.companyId)) fail(`${p.name}: unknown company ${p.companyId}`);
  for (const x of [...p.education, ...p.experience, ...p.facts]) if (!isUrl(x.source)) fail(`${p.name}: fact without a valid source`);
  if (p.hometown && !isUrl(p.hometown.source)) fail(`${p.name}: hometown without a source`);
  if (p.current !== (p.status === "current")) fail(`${p.name}: current flag disagrees with status`);
  const company = db.companies.find((c) => c.id === p.companyId);
  if (p.current && company?.emailIntel.acceptsMail && !p.email.best) fail(`${p.name}: no best address`);
  for (const c of p.email.candidates) {
    if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(c.address)) fail(`${p.name}: malformed address ${c.address}`);
    const domains = [company.emailDomain, ...(company.emailIntel.altDomains?.domains ?? [])];
    if (!domains.includes(c.address.split("@")[1])) fail(`${p.name}: ${c.address} is not on a company mail domain`);
    if ((c.status === "published" || c.status === "verified") && !c.source) fail(`${p.name}: ${c.status} ${c.address} has no proof link`);
    if (c.status === "published" || c.status === "verified") {
      if (addresses.has(c.address)) fail(`${c.address} confirmed for both ${addresses.get(c.address)} and ${p.name}`);
      addresses.set(c.address, p.name);
    }
  }
  const sorted = [...p.email.candidates].sort((a, b) => b.confidence - a.confidence);
  if (sorted[0]?.address !== p.email.candidates[0]?.address) fail(`${p.name}: candidates not sorted by confidence`);
}

const s = db.stats;
const current = db.people.filter((p) => p.current);
if (s.currentFounders !== current.length) fail(`stats.currentFounders ${s.currentFounders} != ${current.length}`);
if (s.companies !== db.companies.length) fail("stats.companies mismatch");
const best = current.reduce((acc, p) => ((acc[p.email.best?.status ?? "invalid"] = (acc[p.email.best?.status ?? "invalid"] ?? 0) + 1), acc), {});
for (const [k, v] of Object.entries(s.email.best)) if ((best[k] ?? 0) !== v) fail(`funnel ${k}: ${v} != ${best[k] ?? 0}`);

console.log(`${db.companies.length} companies, ${db.people.length} people (${current.length} current), ${addresses.size} confirmed addresses`);
console.log("best address status:", best);
if (failures.length) {
  console.error(`\n${failures.length} problem(s):\n- ${failures.join("\n- ")}`);
  process.exit(1);
}
console.log("All database checks passed.");
