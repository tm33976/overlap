// Step 1: resolve the long-list to Wikidata items and pull structured, CC0
// facts about each company and its founders.
//   in:  data/seed/longlist.json
//   out: data/raw/wikidata.json
import { chunk, fetchCached, qid, readJson, sparql, writeJson } from "./lib/net.mjs";

const seed = await readJson("data/seed/longlist.json");
const companies = seed.companies;

const hostOf = (url) => {
  try {
    return new URL(url.startsWith("http") ? url : `https://${url}`).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
};

// 1. Wikipedia titles -> Wikidata QIDs (follows redirects).
async function resolveTitles(titles) {
  const map = new Map();
  for (const group of chunk(titles, 40)) {
    const url =
      "https://en.wikipedia.org/w/api.php?action=query&format=json&redirects=1&prop=pageprops&ppprop=wikibase_item&titles=" +
      encodeURIComponent(group.join("|"));
    const res = await fetchCached(url);
    if (!res.ok) continue;
    const q = res.data.query ?? {};
    const alias = new Map();
    for (const n of q.normalized ?? []) alias.set(n.to, n.from);
    for (const r of q.redirects ?? []) alias.set(r.to, alias.get(r.from) ?? r.from);
    for (const page of Object.values(q.pages ?? {})) {
      const item = page.pageprops?.wikibase_item;
      if (!item) continue;
      const original = alias.get(page.title) ?? page.title;
      map.set(original, { qid: item, title: page.title });
      map.set(page.title, { qid: item, title: page.title });
    }
  }
  return map;
}

// 2. Fallback: search Wikidata by name, keep a hit only if its website matches
//    our domain hint or it is tied to India.
async function searchByName(name, siteHint) {
  const url =
    "https://www.wikidata.org/w/api.php?action=wbsearchentities&format=json&language=en&type=item&limit=7&search=" +
    encodeURIComponent(name);
  const res = await fetchCached(url);
  const hits = res.ok ? res.data.search ?? [] : [];
  if (!hits.length) return null;
  const ids = hits.map((h) => `wd:${h.id}`).join(" ");
  const rows = await sparql(`
    SELECT ?item ?site ?inIndia WHERE {
      VALUES ?item { ${ids} }
      OPTIONAL { ?item wdt:P856 ?site . }
      BIND(EXISTS { { ?item wdt:P17 wd:Q668 } UNION { ?item wdt:P159/wdt:P17 wd:Q668 } } AS ?inIndia)
    }`);
  const want = hostOf(siteHint ?? "");
  const byId = new Map();
  for (const r of rows) {
    const id = qid(r.item);
    const entry = byId.get(id) ?? { sites: new Set(), inIndia: r.inIndia === "true" };
    if (r.site) entry.sites.add(hostOf(r.site));
    byId.set(id, entry);
  }
  for (const h of hits) {
    const e = byId.get(h.id);
    if (e && want && e.sites.has(want)) return { qid: h.id, via: "search+website" };
  }
  for (const h of hits) {
    const e = byId.get(h.id);
    if (e?.inIndia && h.label?.toLowerCase() === name.toLowerCase()) return { qid: h.id, via: "search+india" };
  }
  return null;
}

const titleMap = await resolveTitles(companies.filter((c) => c.wiki).map((c) => c.wiki));
const resolved = [];
for (const c of companies) {
  let hit = c.wiki ? titleMap.get(c.wiki) : null;
  let via = hit ? "wikipedia" : null;
  if (!hit) {
    const s = await searchByName(c.name, c.site);
    if (s) {
      hit = { qid: s.qid, title: null };
      via = s.via;
    }
  }
  resolved.push({ ...c, qid: hit?.qid ?? null, wikiTitle: hit?.title ?? null, resolvedVia: via });
}

const ids = [...new Set(resolved.filter((c) => c.qid).map((c) => c.qid))];
const values = (list) => list.map((id) => `wd:${id}`).join(" ");

// 3. Company facts.
const companyFacts = new Map(ids.map((id) => [id, { founders: [], industries: [], websites: [], hq: [], parents: [], listedOn: [], github: [], twitter: [], linkedin: [], employees: null, inception: null, dissolved: null, label: null, description: null, enwiki: null }]));
for (const group of chunk(ids, 60)) {
  const core = await sparql(`
    SELECT ?c ?cLabel ?cDescription ?inception ?dissolved ?enwiki WHERE {
      VALUES ?c { ${values(group)} }
      OPTIONAL { ?c wdt:P571 ?inception . }
      OPTIONAL { ?c wdt:P576 ?dissolved . }
      OPTIONAL { ?enwiki schema:about ?c ; schema:isPartOf <https://en.wikipedia.org/> . }
      SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
    }`);
  for (const r of core) {
    const f = companyFacts.get(qid(r.c));
    f.label = r.cLabel;
    f.description = r.cDescription ?? null;
    f.inception ??= r.inception?.slice(0, 10) ?? null;
    f.dissolved ??= r.dissolved?.slice(0, 10) ?? null;
    f.enwiki ??= r.enwiki ?? null;
  }
  const multi = await sparql(`
    SELECT ?c ?p ?v ?vLabel WHERE {
      VALUES ?c { ${values(group)} }
      VALUES ?p { wdt:P112 wdt:P452 wdt:P856 wdt:P159 wdt:P749 wdt:P127 wdt:P414 wdt:P2037 wdt:P2002 wdt:P4264 }
      ?c ?p ?v .
      SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
    }`);
  const key = {
    P112: "founders", P452: "industries", P856: "websites", P159: "hq", P749: "parents", P127: "parents",
    P414: "listedOn", P2037: "github", P2002: "twitter", P4264: "linkedin",
  };
  for (const r of multi) {
    const f = companyFacts.get(qid(r.c));
    const prop = r.p.split("/").pop();
    const k = key[prop];
    const isItem = r.v.startsWith("http://www.wikidata.org/entity/Q");
    const value = prop === "P112" ? { qid: qid(r.v), name: r.vLabel } : isItem ? r.vLabel : r.v;
    if (prop === "P112" && !isItem) continue;
    const list = f[k];
    if (!list.some((x) => JSON.stringify(x) === JSON.stringify(value))) list.push(value);
  }
  const staff = await sparql(`
    SELECT ?c ?n ?t WHERE {
      VALUES ?c { ${values(group)} }
      ?c p:P1128 ?st . ?st ps:P1128 ?n .
      OPTIONAL { ?st pq:P585 ?t . }
    }`);
  for (const r of staff) {
    const f = companyFacts.get(qid(r.c));
    const t = r.t?.slice(0, 10) ?? "0000";
    if (!f.employees || t > f.employees.asOf) f.employees = { count: Number(r.n), asOf: t === "0000" ? null : t };
  }
}

// 4. Founder facts: education, employers, occupation, birthplace state, links.
const founderIds = [...new Set([...companyFacts.values()].flatMap((f) => f.founders.map((x) => x.qid)))];
const people = new Map(founderIds.map((id) => [id, { qid: id, name: null, description: null, enwiki: null, image: null, education: [], employers: [], occupations: [], birthplace: null, homeState: null, twitter: null, linkedin: null, website: null }]));
for (const group of chunk(founderIds, 60)) {
  const core = await sparql(`
    SELECT ?h ?hLabel ?hDescription ?enwiki ?image ?pobLabel ?stateLabel ?tw ?li ?site WHERE {
      VALUES ?h { ${values(group)} }
      OPTIONAL { ?enwiki schema:about ?h ; schema:isPartOf <https://en.wikipedia.org/> . }
      OPTIONAL { ?h wdt:P18 ?image . }
      OPTIONAL { ?h wdt:P19 ?pob .
        OPTIONAL { ?pob wdt:P131* ?state . ?state wdt:P31 ?stype . VALUES ?stype { wd:Q12443800 wd:Q467745 } } }
      OPTIONAL { ?h wdt:P2002 ?tw . }
      OPTIONAL { ?h wdt:P6634 ?li . }
      OPTIONAL { ?h wdt:P856 ?site . }
      SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
    }`);
  for (const r of core) {
    const p = people.get(qid(r.h));
    p.name = r.hLabel;
    p.description ??= r.hDescription ?? null;
    p.enwiki ??= r.enwiki ?? null;
    p.image ??= r.image ?? null;
    p.birthplace ??= r.pobLabel ?? null;
    p.homeState ??= r.stateLabel ?? null;
    p.twitter ??= r.tw ?? null;
    p.linkedin ??= r.li ?? null;
    p.website ??= r.site ?? null;
  }
  const edu = await sparql(`
    SELECT ?h ?sch ?schLabel ?degLabel ?majorLabel ?start ?end WHERE {
      VALUES ?h { ${values(group)} }
      ?h p:P69 ?st . ?st ps:P69 ?sch .
      OPTIONAL { ?st pq:P512 ?deg . }
      OPTIONAL { ?st pq:P812 ?major . }
      OPTIONAL { ?st pq:P580 ?start . }
      OPTIONAL { ?st pq:P582 ?end . }
      SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
    }`);
  for (const r of edu) {
    const p = people.get(qid(r.h));
    const entry = { qid: qid(r.sch), school: r.schLabel, degree: r.degLabel ?? null, field: r.majorLabel ?? null, start: r.start?.slice(0, 4) ?? null, end: r.end?.slice(0, 4) ?? null };
    if (!p.education.some((e) => e.qid === entry.qid && e.degree === entry.degree)) p.education.push(entry);
  }
  const work = await sparql(`
    SELECT ?h ?org ?orgLabel ?roleLabel ?start ?end WHERE {
      VALUES ?h { ${values(group)} }
      ?h p:P108 ?st . ?st ps:P108 ?org .
      OPTIONAL { ?st pq:P39 ?role . }
      OPTIONAL { ?st pq:P580 ?start . }
      OPTIONAL { ?st pq:P582 ?end . }
      SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
    }`);
  for (const r of work) {
    const p = people.get(qid(r.h));
    const entry = { qid: qid(r.org), company: r.orgLabel, role: r.roleLabel ?? null, start: r.start?.slice(0, 4) ?? null, end: r.end?.slice(0, 4) ?? null };
    if (!p.employers.some((e) => e.qid === entry.qid)) p.employers.push(entry);
  }
  const occ = await sparql(`
    SELECT ?h ?oLabel WHERE {
      VALUES ?h { ${values(group)} }
      ?h wdt:P106 ?o .
      SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
    }`);
  for (const r of occ) {
    const p = people.get(qid(r.h));
    if (!p.occupations.includes(r.oLabel)) p.occupations.push(r.oLabel);
  }
}

const out = resolved.map((c) => ({ ...c, wikidata: c.qid ? companyFacts.get(c.qid) : null }));
await writeJson("data/raw/wikidata.json", { fetchedAt: new Date().toISOString(), companies: out, people: Object.fromEntries(people) });

// Coverage report.
let withFounders = 0, founderCount = 0, withEdu = 0, withWork = 0;
const rows = [];
for (const c of out) {
  const f = c.wikidata;
  const fs = f?.founders ?? [];
  if (fs.length) withFounders++;
  founderCount += fs.length;
  const e = fs.filter((x) => people.get(x.qid)?.education.length).length;
  const w = fs.filter((x) => people.get(x.qid)?.employers.length).length;
  withEdu += e;
  withWork += w;
  rows.push(
    [c.name.padEnd(22), (c.qid ?? "-").padEnd(11), (f?.inception?.slice(0, 4) ?? "-").padEnd(5), String(fs.length).padStart(2), `edu ${e}`, `work ${w}`, f?.listedOn.length ? "LISTED" : "", f?.parents.length ? `parent:${f.parents.join("/")}` : "", f?.dissolved ? "DISSOLVED" : "", f?.github.length ? `gh:${f.github.join(",")}` : ""].join(" "),
  );
}
console.log(rows.join("\n"));
console.log(`\nresolved ${out.filter((c) => c.qid).length}/${out.length} companies; ${withFounders} have founders on Wikidata (${founderCount} founders, ${withEdu} with education, ${withWork} with employers)`);
