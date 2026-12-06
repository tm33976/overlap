// Founder email candidates from a name and a company domain. Shared by the
// sourcing pipeline (run directly by Node) and the app, so it has no imports.

export type PatternId =
  | "first"
  | "first.last"
  | "firstlast"
  | "flast"
  | "f.last"
  | "firstl"
  | "first_last"
  | "last"
  | "last.first"
  | "first-last"
  | "lastf"
  | "fl";

export const PATTERNS: { id: PatternId; label: string; build: (n: NameParts) => string | null }[] = [
  { id: "first", label: "{first}", build: (n) => n.first },
  { id: "first.last", label: "{first}.{last}", build: (n) => (n.last ? `${n.first}.${n.last}` : null) },
  { id: "firstlast", label: "{first}{last}", build: (n) => (n.last ? `${n.first}${n.last}` : null) },
  { id: "flast", label: "{f}{last}", build: (n) => (n.last ? `${n.first[0]}${n.last}` : null) },
  { id: "f.last", label: "{f}.{last}", build: (n) => (n.last ? `${n.first[0]}.${n.last}` : null) },
  { id: "firstl", label: "{first}{l}", build: (n) => (n.last ? `${n.first}${n.last[0]}` : null) },
  { id: "first_last", label: "{first}_{last}", build: (n) => (n.last ? `${n.first}_${n.last}` : null) },
  { id: "last", label: "{last}", build: (n) => n.last || null },
  { id: "last.first", label: "{last}.{first}", build: (n) => (n.last ? `${n.last}.${n.first}` : null) },
  { id: "first-last", label: "{first}-{last}", build: (n) => (n.last ? `${n.first}-${n.last}` : null) },
  { id: "lastf", label: "{last}{f}", build: (n) => (n.last ? `${n.last}${n.first[0]}` : null) },
  { id: "fl", label: "{f}{l}", build: (n) => (n.last ? `${n.first[0]}${n.last[0]}` : null) },
];

// Starting beliefs before any evidence about a domain: Hunter's per-company
// format shares (12M+ addresses; {first}@ 49.9%, {f}{last}@ 12.2%,
// {first}.{last}@ 11.5%, ...), nudged toward {first}@ and {first}.{last}@
// because small companies skew that way (docs/research/pricing-2026.md §4).
// The pipeline then blends in the formats it observes on the sample's own
// sites (data/db.json -> emailStats).
export const DEFAULT_PRIORS: Record<PatternId, number> = {
  first: 0.46,
  "first.last": 0.14,
  flast: 0.11,
  last: 0.06,
  firstlast: 0.05,
  "f.last": 0.04,
  firstl: 0.03,
  lastf: 0.03,
  first_last: 0.02,
  fl: 0.02,
  "last.first": 0.02,
  "first-last": 0.02,
};

export type NameParts = { first: string; last: string };

const ROLE_LOCALS = new Set([
  "info", "hello", "hi", "hey", "support", "contact", "contactus", "careers", "career", "jobs", "hr", "hiring", "talent",
  "recruitment", "press", "media", "pr", "legal", "privacy", "grievance", "grievances", "security", "sales", "partnerships",
  "partners", "partner", "team", "admin", "billing", "care", "help", "feedback", "investors", "investor", "compliance",
  "nodal", "nodalofficer", "dpo", "abuse", "noreply", "no-reply", "donotreply", "marketing", "business", "biz", "ops",
  "operations", "accounts", "finance", "founders", "founder", "office", "enquiry", "enquiries", "inquiry", "query",
  "queries", "customercare", "customer", "service", "services", "devrel", "community", "events", "hello.world", "mail",
  "notifications", "alerts", "events", "growth", "product", "design", "engineering", "tech", "data", "research",
  "safety", "trust", "escalation", "escalations", "complaints", "grievance.officer", "grievanceofficer", "dataprotection",
]);

export function isRoleAddress(local: string): boolean {
  const l = local.toLowerCase();
  if (ROLE_LOCALS.has(l)) return true;
  return /^(support|help|care|info|hr|careers|jobs|press|legal|privacy|grievance|security|sales|partner|billing|noreply|no-reply|compliance|nodal|dpo)[._-]?/.test(l);
}

export function normaliseToken(token: string): string {
  return token
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z]/g, "");
}

// Initials such as "SR" in "Rishikesh SR" or "R." are not surnames, so they
// never feed {last}-based guesses.
const isInitials = (raw: string) => /^[A-Z]{1,3}\.?$/.test(raw) || /^([A-Z]\.)+$/.test(raw);

export function splitName(fullName: string): NameParts | null {
  const cleaned = fullName
    .replace(/\(.*?\)/g, " ")
    .replace(/\b(dr|mr|ms|mrs|prof|er)\.?\s+/gi, " ")
    .trim();
  const raw = cleaned.split(/\s+/).filter(Boolean);
  const full = raw.filter((t, i) => i === 0 || !isInitials(t)).map(normaliseToken).filter((t) => t.length > 1);
  if (!full.length) return null;
  if (full.length === 1) return { first: full[0], last: "" };
  return { first: full[0], last: full[full.length - 1] };
}

export function buildLocal(pattern: PatternId, parts: NameParts): string | null {
  const p = PATTERNS.find((x) => x.id === pattern);
  return p ? p.build(parts) : null;
}

// Which patterns would produce `local` for this person? Used to learn a
// domain's pattern from a published address with a known name next to it.
export function matchPatterns(local: string, fullName: string): PatternId[] {
  const parts = splitName(fullName);
  if (!parts) return [];
  const l = local.toLowerCase();
  return PATTERNS.filter((p) => p.build(parts) === l).map((p) => p.id);
}

export type CandidateStatus = "published" | "verified" | "likely" | "guess" | "risky" | "invalid";

export type EmailCandidate = {
  address: string;
  pattern: PatternId | "other";
  confidence: number;
  status: CandidateStatus;
  why: string;
  source?: string;
};

// Evidence about one exact address: where it was printed (published) or what
// independently proves the mailbox exists (confirmed, e.g. a Gravatar account,
// which requires verifying the address).
export type Proof = { label: string; url?: string };

export type DomainEvidence = {
  acceptsMail: boolean;
  pattern?: PatternId | null;
  patternSupport?: number;
  catchAll?: boolean | null;
  // Other mail domains the company owns; only addresses with direct evidence
  // are accepted on them, never pattern guesses.
  altDomains?: string[];
};

export type SmtpResult = Record<string, "accepted" | "rejected" | "unknown">;

export function rankCandidates(
  fullName: string,
  domain: string,
  evidence: DomainEvidence,
  priors: Record<PatternId, number> = DEFAULT_PRIORS,
  smtp: SmtpResult = {},
  published: Record<string, Proof> = {},
  confirmed: Record<string, Proof> = {},
): EmailCandidate[] {
  const parts = splitName(fullName);
  if (!parts || !domain) return [];

  const weights = new Map<PatternId, number>();
  for (const p of PATTERNS) {
    if (!p.build(parts)) continue;
    weights.set(p.id, priors[p.id] ?? 0.01);
  }
  if (evidence.pattern && weights.has(evidence.pattern)) {
    const boost = evidence.patternSupport && evidence.patternSupport > 1 ? 0.85 : 0.72;
    const rest = [...weights.entries()].filter(([id]) => id !== evidence.pattern);
    const restTotal = rest.reduce((s, [, w]) => s + w, 0) || 1;
    for (const [id, w] of rest) weights.set(id, (w / restTotal) * (1 - boost));
    weights.set(evidence.pattern, boost);
  }
  const total = [...weights.values()].reduce((s, w) => s + w, 0) || 1;

  const seen = new Set<string>();
  const out: EmailCandidate[] = [];
  const entries: [PatternId | "other", number, string][] = [];
  for (const [id, w] of weights) {
    const local = buildLocal(id, parts);
    if (local) entries.push([id, w / total, `${local}@${domain}`]);
  }
  // Addresses with direct evidence join the list even when they follow no
  // common format (e.g. soham.g@).
  for (const address of [...Object.keys(published), ...Object.keys(confirmed)]) {
    const [local, d] = address.split("@");
    if (d === domain || evidence.altDomains?.includes(d)) entries.push([matchPatterns(local, fullName)[0] ?? "other", 0, address]);
  }
  for (const [id, prior, address] of entries) {
    if (seen.has(address)) continue;
    seen.add(address);
    let confidence = prior;
    let status: CandidateStatus = "guess";
    let why = `Common founder format ${PATTERNS.find((p) => p.id === id)?.label ?? address.split("@")[0]}`;
    let source: string | undefined;
    if (evidence.pattern === id) {
      status = "likely";
      why = `Matches the format published on ${domain}`;
    }
    const probe = smtp[address];
    const pub = published[address];
    const conf = confirmed[address];
    if (!evidence.acceptsMail) {
      status = "invalid";
      confidence = 0;
      why = `${domain} has no mail server (no MX record)`;
    } else if (probe === "rejected") {
      status = "invalid";
      confidence = 0;
      why = "Mail server rejected this mailbox";
    } else if (conf) {
      status = "verified";
      confidence = 0.96;
      why = pub ? `${conf.label}; also published on ${pub.label}` : conf.label;
      source = conf.url ?? pub?.url;
    } else if (probe === "accepted" && evidence.catchAll === false) {
      status = "verified";
      confidence = 0.97;
      why = pub ? `Published on ${pub.label}, and the mail server accepts it` : "Mail server accepted this mailbox and rejects made-up ones";
      source = pub?.url;
    } else if (pub) {
      status = "published";
      confidence = 0.95;
      why = `Published on ${pub.label}`;
      source = pub.url;
    } else if (probe === "accepted" && evidence.catchAll) {
      status = status === "likely" ? "likely" : "risky";
      why += "; domain accepts every address, so the server check cannot confirm it";
    }
    out.push({ address, pattern: id, confidence: Math.round(confidence * 1000) / 1000, status, why, ...(source ? { source } : {}) });
  }
  return out.sort((a, b) => b.confidence - a.confidence);
}

export function bestCandidate(list: EmailCandidate[]): EmailCandidate | null {
  return list.find((c) => c.status !== "invalid") ?? null;
}
