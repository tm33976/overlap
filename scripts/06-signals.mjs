// Step 6: more public signals for founder addresses, none of which contact
// the person.
//   - DNS: addresses published in DMARC (rua/ruf), TLS-RPT and the SOA contact
//   - RDAP: registrant/admin emails when the registry doesn't redact them
//   - Gravatar: an avatar exists only if an account was registered (and
//     email-confirmed) with that exact address
//   - keys.openpgp.org: lists an address only after its owner verified it
//   in:  src/data/db.json
//   out: data/raw/signals.json
import { createHash } from "node:crypto";
import dns from "node:dns/promises";
import { fetchCached, readJson, statusCached, writeJson } from "./lib/net.mjs";
import { isRoleAddress, matchPatterns } from "../src/lib/email/patterns.ts";

const db = await readJson("src/data/db.json");
const companies = new Map(db.companies.map((c) => [c.id, c]));
const people = db.people.filter((p) => p.current);

const mailtos = (record) =>
  [...(record ?? "").matchAll(/mailto:([^,;!\s]+)/gi)].map((m) => decodeURIComponent(m[1]).toLowerCase());

async function txt(name) {
  try {
    return (await dns.resolveTxt(name)).map((parts) => parts.join(""));
  } catch {
    return [];
  }
}

async function dnsAddresses(domain) {
  const dmarc = (await txt(`_dmarc.${domain}`)).find((t) => /^v=dmarc1/i.test(t)) ?? null;
  const tlsrpt = (await txt(`_smtp._tls.${domain}`)).find((t) => /^v=tlsrptv1/i.test(t)) ?? null;
  let soaContact = null;
  try {
    const soa = await dns.resolveSoa(domain);
    // RNAME: first unescaped dot separates the local part.
    const [local, ...rest] = soa.hostmaster.replace(/\\\./g, "\u0000").split(".");
    soaContact = `${local.replace(/\u0000/g, ".")}@${rest.join(".")}`.toLowerCase();
  } catch {
    // no SOA
  }
  const found = [
    ...mailtos(dmarc?.match(/rua=([^;]+)/i)?.[1]).map((a) => ({ address: a, source: "DMARC rua" })),
    ...mailtos(dmarc?.match(/ruf=([^;]+)/i)?.[1]).map((a) => ({ address: a, source: "DMARC ruf" })),
    ...mailtos(tlsrpt).map((a) => ({ address: a, source: "TLS-RPT rua" })),
    ...(soaContact ? [{ address: soaContact, source: "SOA contact" }] : []),
  ];
  return { dmarc, tlsrpt, soaContact, found };
}

async function rdapEmails(domain) {
  const res = await fetchCached(`https://rdap.org/domain/${domain}`, { headers: { Accept: "application/rdap+json" }, gapMs: 1500 });
  if (!res.ok || !res.data) return [];
  const out = new Set();
  const walk = (node) => {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) return node.forEach(walk);
    for (const [k, v] of Object.entries(node)) {
      if (k === "vcardArray" && Array.isArray(v?.[1])) {
        for (const field of v[1]) if (field[0] === "email" && typeof field[3] === "string") out.add(field[3].toLowerCase());
      } else walk(v);
    }
  };
  walk(res.data);
  return [...out];
}

const sha256 = (s) => createHash("sha256").update(s.trim().toLowerCase()).digest("hex");
const md5 = (s) => createHash("md5").update(s.trim().toLowerCase()).digest("hex");

const domains = {};
const founderHits = [];
const formatEvidence = [];

for (const c of db.companies) {
  const domain = c.emailIntel.domain;
  if (domains[domain]) continue;
  const d = await dnsAddresses(domain);
  const rdap = await rdapEmails(domain);
  const all = [...d.found, ...rdap.map((a) => ({ address: a, source: "RDAP" }))];
  const founders = db.people.filter((p) => p.companyId === c.id);
  for (const { address, source } of all) {
    const [local, at] = address.split("@");
    if (!at || !(at === domain || at.endsWith(`.${domain}`))) continue;
    if (isRoleAddress(local)) continue;
    for (const f of founders) {
      const patterns = matchPatterns(local, f.name);
      if (patterns.length) {
        founderHits.push({ personId: f.id, address, source, url: `dns:${domain}`, kind: "published" });
        formatEvidence.push({ domain, pattern: patterns[0], address, source });
      }
    }
  }
  domains[domain] = { dmarc: d.dmarc, tlsrpt: d.tlsrpt, soaContact: d.soaContact, rdapEmails: rdap, addresses: all };
  console.log(`${domain.padEnd(20)} dns/rdap addresses: ${all.map((a) => `${a.address} (${a.source})`).join(", ") || "-"}`);
}

const gravatar = {};
const openpgp = {};
for (const p of people) {
  const candidates = p.email.candidates.filter((x) => x.status !== "invalid").slice(0, 5);
  for (const cand of candidates) {
    const g = await statusCached(`https://gravatar.com/avatar/${sha256(cand.address)}?d=404&s=8`, { gapMs: 150 });
    gravatar[cand.address] = g.status === 200;
    if (g.status === 200) {
      const profile = await fetchCached(`https://en.gravatar.com/${md5(cand.address)}.json`, { gapMs: 500 });
      const entry = profile.ok ? profile.data?.entry?.[0] : null;
      founderHits.push({ personId: p.id, address: cand.address, source: "Gravatar", url: entry?.profileUrl ?? "https://gravatar.com", displayName: entry?.displayName ?? null, kind: "verified" });
    }
  }
  for (const cand of candidates.slice(0, 3)) {
    const k = await statusCached(`https://keys.openpgp.org/vks/v1/by-email/${encodeURIComponent(cand.address)}`, { gapMs: 1100 });
    openpgp[cand.address] = k.status === 200;
    if (k.status === 200) founderHits.push({ personId: p.id, address: cand.address, source: "keys.openpgp.org", url: `https://keys.openpgp.org/search?q=${encodeURIComponent(cand.address)}`, kind: "published" });
  }
  const hits = founderHits.filter((h) => h.personId === p.id);
  if (hits.length) console.log(`${p.name.padEnd(28)} ${hits.map((h) => `${h.address} via ${h.source}`).join("; ")}`);
}

await writeJson("data/raw/signals.json", {
  checkedAt: new Date().toISOString(),
  domains,
  gravatarChecked: Object.keys(gravatar).length,
  gravatarHits: Object.values(gravatar).filter(Boolean).length,
  openpgpChecked: Object.keys(openpgp).length,
  openpgpHits: Object.values(openpgp).filter(Boolean).length,
  founderHits,
  formatEvidence,
});
console.log(`\nGravatar: ${Object.values(gravatar).filter(Boolean).length}/${Object.keys(gravatar).length} candidates have an account. OpenPGP: ${Object.values(openpgp).filter(Boolean).length}/${Object.keys(openpgp).length}. Founder hits: ${founderHits.length}.`);
