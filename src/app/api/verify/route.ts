import dns from "node:dns/promises";
import { isRoleAddress } from "@/lib/email/patterns";

// Checks an address (or a bare domain) without sending anything: syntax, MX,
// mail host, SPF and DMARC. Mailbox-level SMTP checks need outbound port 25,
// which serverless hosts block; scripts/05-smtp-verify.mjs does that offline.

const EMAIL = /^[a-z0-9._%+-]+@([a-z0-9-]+\.)+[a-z]{2,}$/i;
const DISPOSABLE = new Set(["mailinator.com", "guerrillamail.com", "10minutemail.com", "tempmail.com", "yopmail.com", "trashmail.com", "sharklasers.com", "getnada.com", "dispostable.com", "maildrop.cc"]);
const FREE = new Set(["gmail.com", "yahoo.com", "outlook.com", "hotmail.com", "icloud.com", "proton.me", "protonmail.com", "rediffmail.com", "yahoo.co.in", "live.com"]);

function providerOf(hosts: string[]): string {
  const h = hosts.join(" ").toLowerCase();
  if (/google(mail)?\.com|aspmx/.test(h)) return "Google Workspace";
  if (/outlook\.com|protection\.outlook/.test(h)) return "Microsoft 365";
  if (/zoho\./.test(h)) return "Zoho Mail";
  if (/pphosted|proofpoint/.test(h)) return "Proofpoint gateway";
  if (/mimecast/.test(h)) return "Mimecast gateway";
  if (/barracuda/.test(h)) return "Barracuda gateway";
  return hosts.length ? "Other" : "None";
}

export async function POST(request: Request) {
  let input: { email?: string; domain?: string };
  try {
    input = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON." }, { status: 400 });
  }
  const email = String(input.email ?? "").trim().toLowerCase();
  const domain = (email.split("@")[1] ?? String(input.domain ?? "")).trim().toLowerCase();
  if (!domain || !/^([a-z0-9-]+\.)+[a-z]{2,}$/.test(domain)) return Response.json({ error: "Give an email address or a domain." }, { status: 400 });

  const checks: { name: string; ok: boolean | null; detail: string }[] = [];
  if (email) checks.push({ name: "Syntax", ok: EMAIL.test(email), detail: EMAIL.test(email) ? "Looks like a valid address." : "Not a valid email address." });

  let mx: string[] = [];
  try {
    mx = (await dns.resolveMx(domain)).sort((a, b) => a.priority - b.priority).map((r) => r.exchange);
  } catch {
    // none
  }
  const provider = providerOf(mx);
  checks.push({ name: "Mail server (MX)", ok: mx.length > 0, detail: mx.length ? `${provider}: ${mx.slice(0, 2).join(", ")}` : "No MX record, so this domain cannot receive email." });

  let spf = false;
  let dmarc: string | null = null;
  try {
    spf = (await dns.resolveTxt(domain)).some((p) => p.join("").toLowerCase().startsWith("v=spf1"));
  } catch {
    // none
  }
  try {
    const rec = (await dns.resolveTxt(`_dmarc.${domain}`)).map((p) => p.join("")).find((t) => t.toLowerCase().startsWith("v=dmarc1"));
    if (rec) dmarc = rec.match(/;\s*p=([a-z]+)/i)?.[1]?.toLowerCase() ?? "none";
  } catch {
    // none
  }
  checks.push({ name: "SPF", ok: spf, detail: spf ? "Domain publishes SPF, so it is set up to send and receive mail." : "No SPF record." });
  checks.push({ name: "DMARC", ok: dmarc !== null, detail: dmarc ? `Policy: ${dmarc}` : "No DMARC record." });

  if (email) {
    const local = email.split("@")[0];
    checks.push({ name: "Personal address", ok: !isRoleAddress(local), detail: isRoleAddress(local) ? "This is a shared inbox (role address), not a person." : "Looks like a person's mailbox." });
  }
  if (DISPOSABLE.has(domain)) checks.push({ name: "Disposable", ok: false, detail: "Throwaway email service." });
  if (FREE.has(domain)) checks.push({ name: "Work domain", ok: false, detail: "Free webmail, not a company domain." });
  checks.push({ name: "Mailbox (SMTP)", ok: null, detail: "Not checked here: serverless hosts block port 25. Run scripts/05-smtp-verify.mjs on a host that allows it." });

  const deliverable = mx.length > 0 && (!email || EMAIL.test(email));
  return Response.json({ domain, provider, mx: mx.slice(0, 3), spf, dmarc, deliverableDomain: deliverable, checks, checkedAt: new Date().toISOString() });
}
