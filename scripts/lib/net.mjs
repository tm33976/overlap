// Polite HTTP for the sourcing pipeline: identifies itself, throttles per host,
// retries transient failures and caches responses on disk so re-runs do not
// hit public APIs again.
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

export const USER_AGENT =
  "OverlapResearchBot/1.0 (+https://github.com/tm33976/overlap; tm3390782@gmail.com)";

const CACHE_DIR = path.resolve("data/.cache");
const lastHit = new Map();

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function throttle(url, gapMs) {
  const host = new URL(url).host;
  const wait = (lastHit.get(host) ?? 0) + gapMs - Date.now();
  if (wait > 0) await sleep(wait);
  lastHit.set(host, Date.now());
}

function cachePath(key) {
  return path.join(CACHE_DIR, createHash("sha1").update(key).digest("hex") + ".json");
}

export async function fetchCached(
  url,
  { as = "json", headers = {}, gapMs = 300, ttlHours = 24 * 14, timeoutMs = 20000, retries = 2, method = "GET", body } = {},
) {
  const key = `${method} ${url} ${body ?? ""}`;
  const file = cachePath(key);
  try {
    const cached = JSON.parse(await readFile(file, "utf8"));
    if (Date.now() - cached.at < ttlHours * 3600_000) return cached.value;
  } catch {
    // cache miss
  }

  let lastError;
  for (let attempt = 0; attempt <= retries; attempt++) {
    await throttle(url, gapMs);
    try {
      const res = await fetch(url, {
        method,
        body,
        headers: { "User-Agent": USER_AGENT, ...headers },
        redirect: "follow",
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (res.status === 429 || res.status >= 500) {
        lastError = new Error(`HTTP ${res.status} for ${url}`);
        await sleep(1500 * (attempt + 1));
        continue;
      }
      const value = {
        ok: res.ok,
        status: res.status,
        url: res.url,
        contentType: res.headers.get("content-type") ?? "",
        data: res.ok ? (as === "json" ? await res.json() : await res.text()) : null,
      };
      await mkdir(CACHE_DIR, { recursive: true });
      await writeFile(file, JSON.stringify({ at: Date.now(), value }));
      return value;
    } catch (error) {
      lastError = error;
      await sleep(1000 * (attempt + 1));
    }
  }
  const failed = { ok: false, status: 0, url, contentType: "", data: null, error: String(lastError?.message ?? lastError) };
  // Remember failures for a day so re-runs do not wait on the same timeouts.
  await mkdir(CACHE_DIR, { recursive: true });
  await writeFile(file, JSON.stringify({ at: Date.now() - (ttlHours - 24) * 3600_000, value: failed }));
  return failed;
}

// HTTP status only (body discarded), cached like fetchCached. For lookups
// where existence is the answer: Gravatar's d=404, keyserver by-email.
export async function statusCached(url, { gapMs = 250, ttlHours = 24 * 14, timeoutMs = 15000 } = {}) {
  const file = cachePath(`STATUS ${url}`);
  try {
    const cached = JSON.parse(await readFile(file, "utf8"));
    if (Date.now() - cached.at < ttlHours * 3600_000) return cached.value;
  } catch {
    // cache miss
  }
  await throttle(url, gapMs);
  let value;
  try {
    const res = await fetch(url, { headers: { "User-Agent": USER_AGENT }, redirect: "follow", signal: AbortSignal.timeout(timeoutMs) });
    await res.arrayBuffer();
    value = { status: res.status };
  } catch (error) {
    value = { status: 0, error: String(error?.message ?? error) };
  }
  if (value.status !== 0 && value.status !== 429) {
    await mkdir(CACHE_DIR, { recursive: true });
    await writeFile(file, JSON.stringify({ at: Date.now(), value }));
  }
  return value;
}

export async function sparql(query) {
  const url = "https://query.wikidata.org/sparql?format=json&query=" + encodeURIComponent(query);
  const res = await fetchCached(url, { headers: { Accept: "application/sparql-results+json" }, gapMs: 1000, timeoutMs: 60000 });
  if (!res.ok) throw new Error(`SPARQL failed (${res.status}): ${res.error ?? ""}`);
  return res.data.results.bindings.map((b) =>
    Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v.value])),
  );
}

export const qid = (uri) => (uri ? uri.split("/").pop() : null);

export function chunk(list, size) {
  const out = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

export async function readJson(file, fallback) {
  try {
    return JSON.parse(await readFile(path.resolve(file), "utf8"));
  } catch {
    if (fallback !== undefined) return fallback;
    throw new Error(`Missing ${file}. Run the earlier pipeline steps first.`);
  }
}

export async function writeJson(file, value) {
  const full = path.resolve(file);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, JSON.stringify(value, null, 2) + "\n");
}
