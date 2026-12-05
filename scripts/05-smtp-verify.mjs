// Step 5 (optional): mailbox check over SMTP without sending anything.
// Run it where outbound port 25 is open (most home ISPs, Vercel and many
// clouds block it; a small VPS that allows it is enough).
//
// Per domain: connect to the best MX, EHLO, MAIL FROM, then
//   RCPT TO:<random-nonsense@domain>  -> accepted means catch-all (inconclusive)
//   RCPT TO:<each founder candidate>  -> 250 accepted / 550 rejected / 4xx unknown
// then QUIT. DATA is never sent, so no message is delivered.
//
//   HELO_DOMAIN=your-vps-domain.com MAIL_FROM=probe@your-vps-domain.com node scripts/05-smtp-verify.mjs [--dry-run]
//   in:  src/data/db.json
//   out: data/raw/smtp-results.json (then re-run 04-build-db.mjs)
import dns from "node:dns/promises";
import net from "node:net";
import { readJson, writeJson } from "./lib/net.mjs";

const HELO = process.env.HELO_DOMAIN ?? "localhost";
const FROM = process.env.MAIL_FROM ?? `probe@${HELO}`;
const DRY = process.argv.includes("--dry-run");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function smtpSession(host) {
  const socket = net.createConnection({ host, port: 25 });
  socket.setTimeout(20000);
  let buffer = "";
  let waiter = null;
  socket.on("data", (chunk) => {
    buffer += chunk.toString("utf8");
    const lines = buffer.split(/\r?\n/);
    const done = lines.find((l) => /^\d{3} /.test(l));
    if (done && waiter) {
      const w = waiter;
      waiter = null;
      const text = buffer;
      buffer = "";
      w.resolve({ code: Number(done.slice(0, 3)), text });
    }
  });
  const fail = (err) => waiter?.reject(err);
  socket.on("timeout", () => fail(new Error("timeout")));
  socket.on("error", fail);
  const read = () => new Promise((resolve, reject) => (waiter = { resolve, reject }));
  return {
    greet: read,
    async cmd(line) {
      const p = read();
      socket.write(line + "\r\n");
      return p;
    },
    close() {
      socket.end("QUIT\r\n");
      socket.destroy();
    },
  };
}

async function canReachPort25() {
  return new Promise((resolve) => {
    const s = net.createConnection({ host: "gmail-smtp-in.l.google.com", port: 25 });
    s.setTimeout(8000);
    s.on("connect", () => {
      s.destroy();
      resolve(true);
    });
    s.on("timeout", () => {
      s.destroy();
      resolve(false);
    });
    s.on("error", () => resolve(false));
  });
}

const db = await readJson("src/data/db.json");
const plan = new Map();
for (const c of db.companies) {
  const addresses = db.people
    .filter((p) => p.companyId === c.id && p.current)
    .flatMap((p) => p.email.candidates.filter((x) => x.status !== "invalid").slice(0, 3).map((x) => x.address));
  if (addresses.length && c.emailIntel.acceptsMail) plan.set(c.emailDomain, addresses);
}

const totalProbes = [...plan.values()].reduce((s, a) => s + a.length + 1, 0);
console.log(`${plan.size} domains, ${totalProbes} RCPT probes planned (one catch-all probe per domain).`);
if (DRY) process.exit(0);

if (!(await canReachPort25())) {
  console.error("Outbound port 25 is blocked from this machine. Run this step on a host that allows SMTP egress.");
  process.exit(2);
}

const results = (await readJson("data/raw/smtp-results.json", { results: {}, catchAll: {} }));
for (const [domain, addresses] of plan) {
  let mx;
  try {
    mx = (await dns.resolveMx(domain)).sort((a, b) => a.priority - b.priority)[0]?.exchange;
  } catch {
    continue;
  }
  if (!mx) continue;
  const s = smtpSession(mx);
  try {
    const hello = await s.greet();
    if (hello.code !== 220) throw new Error(`greeting ${hello.code}`);
    await s.cmd(`EHLO ${HELO}`);
    const from = await s.cmd(`MAIL FROM:<${FROM}>`);
    if (from.code >= 400) throw new Error(`MAIL FROM refused: ${from.text.trim()}`);
    const nonsense = `zz-${Math.random().toString(36).slice(2, 10)}-nobody@${domain}`;
    const probe = await s.cmd(`RCPT TO:<${nonsense}>`);
    results.catchAll[domain] = probe.code === 250;
    for (const address of addresses) {
      await sleep(1200);
      const r = await s.cmd(`RCPT TO:<${address}>`);
      results.results[address] = r.code === 250 || r.code === 251 ? "accepted" : r.code >= 500 ? "rejected" : "unknown";
    }
    console.log(`${domain.padEnd(22)} catch-all=${results.catchAll[domain]} ${addresses.map((a) => `${a.split("@")[0]}:${results.results[a]}`).join(" ")}`);
  } catch (error) {
    console.log(`${domain.padEnd(22)} skipped (${error.message})`);
  } finally {
    s.close();
  }
  await sleep(3000);
}
results.checkedAt = new Date().toISOString();
await writeJson("data/raw/smtp-results.json", results);
console.log("Saved data/raw/smtp-results.json. Re-run: node scripts/04-build-db.mjs");
