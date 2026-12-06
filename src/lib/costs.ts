// Cost per 1,000 founders for each way of getting a usable address. Vendor
// prices from docs/research/pricing-2026.md (checked 6 Dec 2026); the
// methodology doc shows the arithmetic.

export type CostRow = { approach: string; perThousand: string; notes: string };

export const COSTS: CostRow[] = [
  {
    approach: "This pipeline, as run here",
    perThousand: "$0",
    notes: "DNS and DNS-published contacts, robots-aware page checks, founders' own sites, exact-match web search with a scripted re-check of every hit, Gravatar and OpenPGP lookups, calibrated ranking. Searches ran through free tools.",
  },
  {
    approach: "+ web search through an API, at scale",
    perThousand: "≈ $3–16",
    notes: "About 3.1 queries per founder (292 for these 94). Brave Search API is $5 per 1k requests with $5 free every month (≈ 320 founders); Serper is about $1 per 1k. Google's Custom Search API is closed to new customers and ends on 1 Jan 2027.",
  },
  {
    approach: "+ own SMTP mailbox check",
    perThousand: "≈ $5 (≈ $0.02 at scale)",
    notes: "One OVHcloud VPS-1 ($4.54/mo) or Contabo (≈$4.75/mo), both open on port 25. About 3,500 RCPT probes per 1,000 founders, ~2.5 h at 25/min. A month of the same box handles ~1M probes.",
  },
  {
    approach: "+ paid verifier for what SMTP can't settle",
    perThousand: "≈ $6–8",
    notes: "18–38% of domains are catch-all. Send those ~300 addresses to a catch-all-aware verifier (Bouncer $8 per 1k, $4 at volume) or Reoon ($1.19 per 1k at 10k).",
  },
  {
    approach: "All-in SaaS email finder",
    perThousand: "$19–65",
    notes: "Icypeas $19 per 1k found, Hunter $24.50–49, Snov.io $39, Apollo $26–65 (unconfirmed). Billed only on found emails; catch-alls still need verifying.",
  },
];
