# Overlap: methodology

**Proofr founding full-stack engineer assignment · Tushar Mishra · December 2026**

Tool: https://overlap-proofr-seven.vercel.app · Database with sources: https://overlap-proofr-seven.vercel.app/data · Code: https://github.com/tm33976/overlap

**In short**

- Overlap is a working cold-email tool for students and early-career engineers who want to work at Indian startups. You upload a CV, see founders ranked by what you genuinely share with them, open a sourced profile for each, review a short email built only from true facts, test-send it to yourself, and track replies and follow-ups.
- I built the database myself: 46 Indian startups I would want to work at, with 106 founders (94 confirmed still in role). It holds 610 facts from 447 distinct sources, every one linked to its source. Open data could not do this job: Wikidata lists founders for only 7 of the 143 companies I checked.
- The founder-email pipeline ran on the whole sample. It covers DNS for all 46 mail domains, about 400 public pages checked within robots.txt, founders' own websites, and pattern priors calibrated on published research and on what I observed. Running it this way costs $0 per 1,000 founders. With a self-hosted SMTP mailbox check it costs about $5, and about $6–8 with a paid verifier for catch-all domains. All-in SaaS finders cost $19–65.
- It is frugal by design. There are no API keys, no paid models and no server database, and the CV never leaves the browser. Open-source models (on-device via WebGPU, or local Ollama) are optional extras, not dependencies.

## 1. Approach

**The problem as I understood it.** Mapped works because a cold email that opens with a real, specific connection ("we both played lacrosse at NYU") gets read. A generic one does not. Doing that at scale is hard for three reasons, and the brief is really about all three:

1. **Knowing enough about each person** to find a genuine overlap with this particular user.
2. **Reaching them,** which means a working email address and a confidence level for it.
3. **Writing it without lying.** It has to be personal and specific, and every claim has to be true. One invented "I loved your talk at…" burns the sender.

My version targets Indian startups instead of investment banks. The user is a student or early-career engineer, someone like me. The recipients are founders, who are busy, get a lot of email, and respond to signal, not flattery.

**What I built.** Overlap covers every Mapped screen:

| Mapped screen | What Overlap does |
| --- | --- |
| Add your background | Upload a PDF, DOCX or TXT CV, or paste text; it is parsed in the browser. Two personal questions follow (hometown, life outside work), then goals, sectors and cities. Last comes an editable "what we read" fact sheet, split into "from your CV" and "from your answers". |
| Find the right people | 94 founders ranked by shared school, past employer, hometown, tech stack and sector. Each row shows the strongest connection and an explainable score. |
| Profile view | "Why this person" with your fact next to theirs, experience, education, sourced facts, the company's verified GitHub footprint, and the evidence behind the email address. |
| Review and send | One email per founder with tone, length and wording controls and an optional open-source AI rewrite. A live truth check runs alongside a "facts used" panel. Test sends go only to you. |
| Track outreach | A pipeline (To send → Sent → Replied → Meeting → Closed), automatic follow-up reminders, one-click follow-up drafts, notes, a timeline and CSV export. |

**From a minimal brief to a product.** I read Mapped's flow screen by screen and turned each screen into a requirement. Then I turned the brief's constraints into design decisions instead of treating them as limits:

- *No API keys, open-source only, frugal* led to a **rules-first engine** that is free, instant and deterministic. Open-source models are an optional layer on top, and the app runs **local-first** with $0 hosting.
- *Do not email real founders* led to **sandboxed sending at the server.** With SMTP configured, the server ignores the requested recipient and only sends to the owner. Without SMTP, mail goes to a test inbox that never delivers.
- *Respect every site's terms* led to **primary sources, robots.txt, and no LinkedIn.** I also dropped a few tempting shortcuts, listed in §3.
- *Keep each email true and personal* led to **provenance on every fact and a truth check.** I treated trust as the core product value.

I built in this order: the data pipeline first (the database is the hard, defensible part), then the engine with unit tests, then the UI, and finally an end-to-end test on a real CV, my own. That last step mattered. My PDF uses LaTeX small caps and symbol-font bullets, which broke section detection completely, and my project titles were longer than my parser expected. The sample CV I had written would never have shown me any of that.

## 2. Data sourcing

**Which startups "I would want to work at".** As an engineer, I chose companies that are:

- product- and engineering-led;
- still private and independent;
- founded in India or running their main engineering in India;
- still run by at least one founder, so there is someone real to write to.

I also wanted a spread of stage and sector rather than only unicorns: AI (Sarvam AI, Composio, Bolna, Smallest.ai), developer tools (Postman, BrowserStack, Hasura, Appsmith, ToolJet, SigNoz, Plane, Atlan), fintech (Razorpay, Zerodha, Cashfree, Juspay, smallcase, Jar, Khatabook), consumer, edtech, health, space and climate (Skyroot, Agnikul, Pixxel, Digantara, Exponent, Euler).

**How I sourced it.**

1. **Long-list (143).** I picked tech-first Indian startups across nine sectors myself.
2. **Open data first, and why it failed.** I resolved all 143 against Wikidata and English Wikipedia. Only 65 resolved, and **founders were listed for just 7 companies (8 people)**. Many Wikipedia articles no longer exist (Razorpay, Upstox and Practo among them). A database built on open data alone would have been nearly empty, so I switched to primary sources. This is a useful finding in itself: Indian startup founders are poorly covered by the knowledge bases most tools scrape.
3. **Shortlist (46),** using the criteria above.
4. **Primary-source research per company.** Sources were company sites, newsrooms and blogs, regulatory filings (for example, Razorpay's December 2026 IPO draft papers), Y Combinator company pages, founders' own websites, podcast interviews, and reputable Indian business press (Economic Times, Mint, Business Standard, Moneycontrol, YourStory, Inc42, Entrackr). Rules: every education entry, past role and fact must carry a URL that supports it; if a fact cannot be sourced it is dropped; no LinkedIn; no personal emails or phone numbers; no birth dates, family or other sensitive data. Hometown appears only where the founder said it publicly (21 of 106).
5. **Engineering footprint.** I added each company's public GitHub organisation via the GitHub API, accepting a match only if the org's website field matches the company domain. 34 matched. This gives the tech stack used for matching and concrete hooks for emails. One false positive was caught and rejected by hand: a spam org that listed a Zerodha referral link as its website.
6. **Status review.** Research surfaced recent changes that a stale database would miss. CRED's founder now leads WhatsApp at Meta, Setu was acquired by Pine Labs and both founders have moved on, and 10 founders in total have left. Two more could not be confirmed as still in role (last confirmed in 2019 and 2021), so they are marked "unconfirmed" rather than guessed either way. Those companies and people stay visible on the data page with the reason, but they are never recommended.

**What came out:** 46 companies, 44 of them recommendable. They have 106 founders, 94 confirmed still in role and 54 of those technical. Education is recorded for 88 founders and past roles for 99. There are 610 facts from 447 distinct sources, plus verified GitHub orgs for 34 companies. Everything is browsable, with sources, at `/data`.

**How AI fit in.** I parallelised the per-company research across AI agents with the strict sourcing rules above, then spot-checked the outputs. For example, I confirmed the Razorpay founders' IIT Roorkee background and roles against the Y Combinator page and Razorpay's newsroom. At scale, the same loop becomes: fetch public pages, have an open-source model extract a structured record, then a human reviews it in about two minutes per company.

## 3. Email-finding method

The goal is not to "find an email". It is to find the most likely address and **say honestly how sure we are**. The pipeline below ran on all 46 companies:

1. **Find the real mail domain.** It is often not the website domain. Zepto mails from `zepto.com`, Jar from `changejar.in`, and Seekho from `seekhoapp.com`; I found these in privacy policies and press releases.
2. **DNS.** MX records show who hosts the mail: 38 domains use Google Workspace, 7 Microsoft 365, and 1 a Barracuda gateway. All 46 accept mail. SPF and DMARC records are stored too.
3. **Learn the address format from public evidence.** I checked about 400 public pages (contact, privacy, terms, `security.txt`), respecting robots.txt and throttled to one request per second per site. One India-specific source works well here: the IT Rules 2021 require many platforms to publish a **Grievance Officer's name and email**, which reveals the format (`asha.rao@` means `{first}.{last}`). I only record the format, the source page and a masked example such as `a***.r**@`, never the address itself.
4. **Founders' own websites.** Two founders publish their work address themselves (at Composio and Razorpay, both `{first}@`). That is the strongest evidence there is, and it also sets the format for their co-founders.
5. **Rank the candidates.** Each founder gets up to 12 pattern candidates, ranked by priors. The priors start from Hunter's study of 12M+ addresses (49.9% of companies use `{first}@`), skewed toward small companies, and are then blended with the formats observed in this sample. Result: `{first}@` 53%, `{first}.{last}@` 15%, `{f}{last}@` 9%.
6. **Verify.**
   - *Done:* syntax, MX, provider, SPF and DMARC. A live "check domain" button sits on every profile.
   - *Scripted, needs a server:* an SMTP mailbox check that sends `RCPT TO` with no message. It first probes a nonsense address to detect catch-all domains, where a "yes" means nothing. Port 25 is blocked on home ISPs, on Vercel and on most clouds; OVHcloud and Contabo VPSs (about $4.50–4.75 a month) leave it open. The script refuses to run when the port is blocked.
   - *For what SMTP can't settle:* catch-all domains (18–38% of domains in published samples) go to a paid verifier that handles catch-alls.
   - *Ground truth:* bounces from real sends feed back into each domain's format.
7. **Label the confidence in the UI:** Published, Verified, Likely, Pattern guess, Risky or Invalid, each with a tooltip.

**On this sample:** 2 addresses are published by the founder, 8 are "likely" (they match a format the company publishes), and 96 are pattern guesses waiting for the SMTP step. The format is known for 6 of 46 domains. I would rather show "pattern guess" honestly than call an unverified address "found".

**What I deliberately did not do.** I did not scrape LinkedIn (its terms forbid it). I did not harvest emails from GitHub commits, which GitHub's Acceptable Use Policy forbids using for unsolicited email. I did not decode addresses hidden behind obfuscation (8 domains); I treat obfuscation as "do not harvest". I did not use Google or Microsoft account-enumeration endpoints. And I emailed nobody.

**Cost per 1,000 founders** (vendor prices checked 6 Dec 2026):

| Approach | Per 1,000 founders | How |
| --- | --- | --- |
| This pipeline, as run | $0 | DNS, public pages, founders' sites and GitHub are all free. Gives published, likely or guess. |
| + own SMTP check | ≈ $5 (≈ $0.02 at volume) | One VPS month (OVHcloud VPS-1 at $4.54, or Contabo at about $4.75). About 3,500 probes take roughly 2.5 hours at 25 per minute, and one box can do about 1M probes a month. |
| + verifier for catch-alls | ≈ $6–8 | About 300 unresolved addresses through a catch-all-aware verifier (Bouncer at $8 per 1k, $4 at volume) or Reoon ($1.19 per 1k). |
| All-in SaaS finder | $19–65 | Icypeas $19 per 1k found, Hunter $24.50–49, Snov.io $39, Apollo $26–65 (unconfirmed). Catch-alls still need verifying. |

The biggest real cost at scale is not verification but **research time**: identifying founders and their backgrounds. With model-assisted extraction and about two minutes of human review per company, 1,000 founders (roughly 400 companies) is about 13 hours of review.

**Compliance.** Founder records are professional, public business information kept with sources. Outreach would be one-to-one, user-reviewed and relevant, with an easy opt-out. A removal contact is on the data page, which fits the spirit of India's DPDP Act (purpose limitation and the right to erasure).

## 4. Matching and personalisation

**Matching is explainable by design.** Each founder gets points for concrete overlaps with the user:

| Signal | Points | Example reason shown |
| --- | --- | --- |
| Same school | 40 | "You both studied at IIT Bombay (they graduated in 2017)" |
| Same past employer | 34 | "Both ex-Microsoft" |
| You already worked at their company | 20 | "Worked at Razorpay" |
| Same hometown city / state | 16 / 10 | "Both from Jaipur" |
| Sector you picked | 14 (8 if secondary) | "You want to work in AI…" |
| Same school network (IIT, NIT, IIIT, IIM) | 12 | "Fellow IITian" |
| Their public stack vs your skills | 6 per skill, max 18 | "Uses TypeScript + Go" |
| Right person for your goal | 10 | "Technical founder: closest to the engineering team you'd join" |
| Preferred city / open source / early team | 6 / 5 / 4 | "Based in Bengaluru" |

The sum is squashed into a 0–100 score. Company quality (my "why it made my list" score) adds a small bonus. The strongest *personal* overlap becomes the "Connection" column, just like Mapped. Matching only works if both sides are normalised. "IIT-B", "IIT Bombay" and "Indian Institute of Technology, Bombay" are the same school; "Flipkart Internet Pvt Ltd" equals "Flipkart"; and words like "Go", "C", "REST" or "Excel" only count as skills inside a CV's skills section.

I chose transparent weights over embeddings on purpose. Every reason is shown to the user and must be true, the results are deterministic and testable, and it costs nothing. Learned weights make sense once there is outcome data (see §9).

**Personalisation without invention.** Each email follows one shape:

1. a greeting;
2. who I am (from my CV);
3. one or two real connections;
4. one proof point from my CV, chosen to match their stack or sector;
5. one clear ask, adjusted to the founder (a CTO is asked for a chat or a pointer to the engineering team);
6. a sign-off with my links.

Subjects follow Mapped's format ("IIT Bombay connection | CS student interested in Composio"). The user can switch tone (warm, direct, formal), length and wording. Every sentence is produced from a recorded fact, and the "facts used" panel shows each one with its source.

**Keeping it true.**

- The composer only assembles facts; it does not generate free text.
- A **truth check** scans the final text, including after the user's edits or an AI rewrite. It flags any school, company, number or proper name that appears in neither the user's profile nor the founder's sourced record. For example, "300%" or "Stanford" would be flagged if they came from nowhere.
- The optional AI rewrite is told to use only the given facts. Its output is truth-checked and shown as a suggestion that the user can accept or discard.
- A unit test generates every tone × length × wording variant for the top 15 matches (270 emails) and requires all of them to pass the truth check.

## 5. Tools and AI used

- **Cursor with Claude (agentic coding).** I used it for architecture, implementation, refactoring and tests. I also ran parallel research agents (founder research in five batches, plus vendor pricing) under strict instructions: source every fact, use no LinkedIn, collect no personal data. I reviewed and spot-checked their outputs.
- **Open-source models inside the product (optional).**
  - WebLLM runs Qwen2.5-1.5B or 0.5B (Apache-2.0) or Phi-4-mini (MIT) in the browser on WebGPU.
  - Ollama runs any local model (default `phi4-mini`).
  - They do two jobs: rewriting drafts, and filling gaps in CV extraction, where model output is only kept if the fact appears in the CV text.
  - Only permissively licensed models are offered, so "open source" holds.
- **Free data tools and APIs:** Wikidata SPARQL, the Wikipedia API, the GitHub REST API, DNS, and Ethereal (a free SMTP test inbox).
- **Free libraries:** unpdf and fflate (in-browser PDF and DOCX parsing), Nodemailer, Zustand, Vitest.
- **No paid APIs, and no keys in the repository.** Optional SMTP and Ollama settings live in `.env.local`, which is git-ignored.

## 6. Tech stack and architecture

```
Browser (Next.js app, local-first)
  ├─ CV → text (unpdf / fflate) → rule-based parser → editable fact sheet
  ├─ matcher (weighted overlaps)  →  ranked people + reasons
  ├─ composer + truth check       →  drafts
  ├─ optional open-source model (WebLLM on WebGPU)
  └─ profile, drafts, pipeline in localStorage (Zustand)
        │ fetch /db.json (static, CDN-cached)
        ▼
Vercel (free tier)
  ├─ static pages: landing, app shell, /data (server-rendered database explorer)
  ├─ /api/send    → Ethereal test inbox, or the owner's SMTP (recipient forced to the owner)
  ├─ /api/verify  → live DNS checks (MX, SPF, DMARC, provider)
  └─ /api/ai      → local Ollama proxy (disabled when hosted)

Offline pipeline (Node 24 scripts, cached HTTP)
  seed → Wikidata check → research JSON → email intel (DNS + public pages + founders' sites)
       → GitHub footprint → curation → src/data/db.json  (+ optional SMTP check on a VPS)
```

**Why this stack.**

- **Next.js** gives one deployment for the static pages and the three API routes.
- **Local-first** means the CV never leaves the device, there is no auth or database to run, and hosting costs $0.
- **A static, versioned database** is fast, free and reviewable in git.
- **Rules first** keeps every email truthful, instant and free.
- The email-pattern and normalisation modules are **plain TypeScript, shared by the app and the pipeline.** Node 24 runs them directly, so the website and the scripts can never disagree.

Tests cover the parser (including a small-caps PDF regression), the ranking and the composer. A GitHub Actions workflow runs lint, the tests and a production build on every push.

## 7. Costs

**Today: $0 a month.**

- Vercel's free tier serves static pages and three light API routes.
- The database is a static file, so there is no database server.
- Test sends use Ethereal, which is free. Optionally, users can send from their own mailbox over SMTP.
- No paid models: the default is rule-based, and the optional models run on the user's GPU or machine.
- The only optional spend is a $4.54-a-month VPS for SMTP mailbox checks.

**At scale (say 50,000 users and 5,000 founders, refreshed monthly):**

- **Hosting** stays cheap because the heavy work runs in users' browsers. A static DB on a CDN plus light APIs fits in about $20–50 a month.
- **Sending** happens from each user's own Gmail or Outlook via OAuth. The volume is theirs and costs us $0, which is also better for deliverability.
- **Data refresh** for 5,000 founders costs about $30–40 in verification, model-assisted extraction (a self-hosted open model on a rented GPU for a few hours costs a few dollars), and about 13 hours of review per 1,000 new founders. That review time is the real cost line.
- **A user database** (accounts, sync, shared opt-out list) on managed Postgres runs $0–25 a month at this size.

## 8. Limitations and trade-offs

- **Most addresses are still pattern guesses.** The SMTP step is built but cannot run from my network or from Vercel (port 25). Catch-all domains need a paid verifier. I chose to label confidence honestly rather than overstate it.
- **Depth over breadth.** 46 companies is small next to Mapped's 20,000 bankers. I chose 106 founders with sourced backgrounds over thousands of thin rows, because a match is only as good as the facts behind it. The pipeline is built to grow.
- **Public data is uneven.** Hometowns are known for 21 of 106 founders, so some founders only match on stack or sector. Early-stage founders have thinner public trails than famous ones.
- **CV parsing is rule-based.** It handles common Indian CV formats, including LaTeX small caps. It does not handle two-column layouts well, and scanned PDFs cannot be read (no OCR). The editable fact sheet and the optional AI gap-fill cover these cases.
- **Rule-based emails can sound templated.** Variants help, and the AI rewrite helps more, but small on-device models need WebGPU and are slow on weak GPUs.
- **Local-first has costs.** There is no sync across devices and no team use. Clearing browser storage loses the pipeline, though export and import exist.
- **Hand-tuned weights.** Without outcome data I cannot yet learn what actually gets replies.
- **Deliberately cut:** real sending via Gmail/Outlook OAuth, send-time scheduling, reply detection, and a Chrome extension. They are out of scope for the assignment, and real sending must not exist during it.

## 9. Beyond the product (brownie points)

**What I would add beyond Mapped**

1. **Warm paths, not just cold emails.** Many "connections" are shared networks: an alumnus who now works at the company, or a co-founder's ex-colleague. A graph of school and employer overlaps can suggest "ask X for an intro" when that beats a cold email.
2. **Timing signals.** New funding, a hiring post, a product launch, or an open-source release are the moments founders are most open to hearing from people. Rank and nudge by recency.
3. **"Show, don't tell" attachments.** For engineers, the strongest cold email links to proof made for that company: a small PR to their open-source repo (34 companies here have public GitHub), a bug report, or a short teardown. Overlap already knows their repos and stack, so it can suggest a concrete starter task.
4. **Reply assistant and meeting prep.** Once someone replies, help with the next message and a one-page brief on the founder and company, built from the same sourced record.
5. **Outcome learning.** With opt-in outcome data, replace the hand weights with a model of reply likelihood, measured on replies and meetings per 10 sends, never on volume.

**How I would engineer it to scale**

- **Data:** scheduled crawlers that respect robots.txt, feeding a queue and extraction workers (a self-hosted open model on vLLM), and then a review UI. Postgres would hold provenance tables (each fact keeps its source and fetch date), and change detection on company pages and news would drive incremental refresh. Entity resolution would run across sources.
- **Email:** a verification service on a small pool of port-25 VPSs with per-domain rate limits, catch-all deep checks via a verifier, and bounce feedback that updates each domain's format.
- **Sending:** from the user's own mailbox via Gmail and Outlook APIs, with per-user throttles, schedule windows and unsubscribe handling.
- **Quality as a metric:** keep the truth check in CI and track its pass rate on model output as a model-evaluation metric, so model upgrades never ship hallucinations.
- **Founder-inbox protection:** cap how many users can email the same founder per week, and keep a shared opt-out list. If founders feel spammed, reply rates collapse for everyone, so protecting their inboxes protects the product.

**How I would shape its direction as founder or product owner**

- **Wedge:** students and early engineers in India reaching startups. It's a large, underserved group, and it is exactly Proofr's community.
- **North-star metric:** meetings booked per user, with reply rate as the health metric. Never emails sent.
- **Positioning:** "the anti-spam outreach tool". Quality caps, truthfulness and founder protection are the brand.
- **Business model:** free for candidates up to a limit, with a paid tier for heavy use. The bigger business is two-sided. Founders get a curated, high-signal inbox and can open their roles to candidates who reached out well. That connects directly to Proofr's B2B hiring offering: candidate outreach becomes the top of the hiring funnel.
- **Partnerships:** college placement cells and startup communities, to seed both sides.
