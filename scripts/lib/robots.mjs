// Minimal robots.txt support: picks the group for our bot (or *), applies the
// longest matching Allow/Disallow rule, understands * and $ wildcards.
import { fetchCached } from "./net.mjs";

const BOT = "overlapresearchbot";

function parse(text) {
  const groups = [];
  let current = null;
  let lastWasAgent = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, "").trim();
    if (!line) continue;
    const idx = line.indexOf(":");
    if (idx < 0) continue;
    const key = line.slice(0, idx).trim().toLowerCase();
    const value = line.slice(idx + 1).trim();
    if (key === "user-agent") {
      if (!lastWasAgent || !current) {
        current = { agents: [], rules: [] };
        groups.push(current);
      }
      current.agents.push(value.toLowerCase());
      lastWasAgent = true;
    } else if ((key === "allow" || key === "disallow") && current) {
      current.rules.push({ allow: key === "allow", path: value });
      lastWasAgent = false;
    } else {
      lastWasAgent = false;
    }
  }
  return groups;
}

function toRegex(rulePath) {
  const escaped = rulePath.replace(/[.+?^{}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*");
  return new RegExp("^" + (escaped.endsWith("\\$") ? escaped.slice(0, -2) + "$" : escaped));
}

export async function loadRobots(origin) {
  const res = await fetchCached(`${origin}/robots.txt`, { as: "text", gapMs: 1000, timeoutMs: 12000, retries: 1 });
  if (!res.ok || typeof res.data !== "string") return { allowed: () => true, found: false };
  const groups = parse(res.data);
  const mine = groups.find((g) => g.agents.some((a) => a !== "*" && BOT.includes(a)));
  const group = mine ?? groups.find((g) => g.agents.includes("*"));
  if (!group) return { allowed: () => true, found: true };
  return {
    found: true,
    allowed(pathname) {
      let best = null;
      for (const rule of group.rules) {
        if (rule.path === "") continue;
        if (toRegex(rule.path).test(pathname)) {
          if (!best || rule.path.length > best.path.length || (rule.path.length === best.path.length && rule.allow)) best = rule;
        }
      }
      return best ? best.allow : true;
    },
  };
}
