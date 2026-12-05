// Step 3b: addresses founders publish themselves. For founders whose personal
// site is known, fetch a few robots-allowed pages and keep an address only if
// it is on their company's domain AND matches their own name.
//   in:  data/research/*.json
//   out: data/raw/founder-sites.json
import { readdir } from "node:fs/promises";
import { fetchCached, readJson, writeJson } from "./lib/net.mjs";
import { loadRobots } from "./lib/robots.mjs";
import { matchPatterns } from "../src/lib/email/patterns.ts";

const EMAIL_RE = /[a-z0-9][a-z0-9._%+-]{0,63}@[a-z0-9][a-z0-9.-]*\.[a-z]{2,24}/gi;
const out = {};

for (const file of await readdir("data/research")) {
  if (!file.endsWith(".json")) continue;
  for (const c of (await readJson(`data/research/${file}`)).companies) {
    const domain = (c.emailDomain ?? "").toLowerCase();
    for (const f of c.founders ?? []) {
      const site = f.links?.website;
      if (!site || !domain) continue;
      let origin;
      try {
        origin = new URL(site).origin;
      } catch {
        continue;
      }
      const robots = await loadRobots(origin);
      const base = new URL(site).pathname.replace(/\/$/, "");
      const paths = [...new Set([base || "/", "/", "/about", "/contact"])];
      for (const p of paths) {
        if (!robots.allowed(p)) continue;
        const res = await fetchCached(origin + p, { as: "text", gapMs: 1000, timeoutMs: 15000, retries: 1 });
        if (!res.ok || typeof res.data !== "string") continue;
        const text = res.data.replace(/&#64;|&commat;/g, "@").replace(/%40/g, "@");
        for (const m of text.matchAll(EMAIL_RE)) {
          const email = m[0].toLowerCase();
          const [local, emailDomain] = email.split("@");
          if (emailDomain !== domain) continue;
          const patterns = matchPatterns(local, f.name);
          if (!patterns.length) continue;
          out[`${c.name}::${f.name}`] = { company: c.name, name: f.name, address: email, patterns, page: res.url };
        }
        if (out[`${c.name}::${f.name}`]) break;
      }
      console.log(`${f.name.padEnd(28)} ${out[`${c.name}::${f.name}`] ? "published address found (" + out[`${c.name}::${f.name}`].patterns.join("/") + ")" : "none on site"}`);
    }
  }
}
await writeJson("data/raw/founder-sites.json", { checkedAt: new Date().toISOString(), published: out });
