import { SECTORS, SECTOR_PHRASE, findKnownCompanies, findSchools, findSectors, isOngoing } from "./normalize";
import type { Company, FactRef, Length, Match, Person, Profile, Reason, Tone } from "./types";

export type Composed = { subject: string; body: string; factsUsed: FactRef[] };

export type ComposeInput = {
  profile: Profile;
  person: Person;
  company: Company;
  match: Match;
  tone: Tone;
  length: Length;
  variant: number;
  signature?: string;
};

const FIELD_SHORT: Record<string, string> = {
  "Computer Science": "CS",
  "Information Technology": "IT",
  "Electronics & Communication": "ECE",
  "Electrical Engineering": "EE",
  "Mathematics & Computing": "MnC",
  "AI & ML": "AI/ML",
};

const ADJECTIVE_ED = new Set([
  "distributed", "automated", "decentralized", "decentralised", "containerized", "containerised", "integrated", "embedded",
  "federated", "personalized", "personalised", "unified", "encrypted", "connected", "simulated", "supervised", "unsupervised",
  "animated", "augmented", "curated", "dedicated", "advanced", "gamified", "managed", "hosted", "accelerated", "optimized",
  "optimised", "customized", "customised", "specialized", "specialised", "localized", "localised", "virtualized", "sandboxed",
]);

const GROUP_NOUN: Record<string, string> = { IIT: "IITian", NIT: "NITian", IIIT: "IIIT student", IIM: "IIM student", DU: "DU student" };

const pick = <T,>(options: T[], variant: number): T => options[((variant % options.length) + options.length) % options.length];
const article = (word: string) => (/^[aeiou]/i.test(word) && !/^(uni|use|eu)/i.test(word) ? "an" : "a");
const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? "";
const trimEnd = (s: string) => s.trim().replace(/[.;,:\s]+$/, "");
const lowerFirst = (s: string) => (s ? s.charAt(0).toLowerCase() + s.slice(1) : s);

export function studying(profile: Profile, year: number): boolean {
  const e = profile.education.find((x) => x.schoolId) ?? profile.education[0];
  return Boolean(e?.endYear && e.endYear + 0.5 >= year);
}

function currentJob(profile: Profile, year: number) {
  const job = profile.experience[0];
  return job && isOngoing(job.period, year) ? job : null;
}

export function identity(profile: Profile, year: number, { withSchool = true } = {}): string {
  const e = profile.education.find((x) => x.schoolId) ?? profile.education[0];
  if (e && (studying(profile, year) || !currentJob(profile, year))) {
    const field = e.field ? FIELD_SHORT[e.field] ?? e.field : null;
    const school = withSchool ? e.school.replace(/\s*\(.*\)$/, "") : "";
    return [school, field, studying(profile, year) ? "student" : "grad"].filter(Boolean).join(" ");
  }
  const job = profile.experience[0];
  if (job?.role) return job.role.replace(/\bintern\b/i, "intern");
  return profile.headline || "Engineer";
}

function whoLine(profile: Profile, year: number, facts: FactRef[]): string {
  const me = firstName(profile.name) || "there";
  const e = profile.education.find((x) => x.schoolId) ?? profile.education[0];
  if (e && studying(profile, year)) {
    const what = [e.degree, e.field].filter(Boolean).join(" ");
    facts.push({ id: "you-edu", text: `${what || "Student"} at ${e.school}${e.endYear ? `, class of ${e.endYear}` : ""}`, origin: "you" });
    return `I'm ${me}, ${what ? `${article(what)} ${what} student` : "a student"} at ${e.school}${e.endYear ? `, graduating in ${e.endYear}` : ""}.`;
  }
  const job = currentJob(profile, year);
  if (job?.role) {
    facts.push({ id: "you-job", text: `${job.role} at ${job.company}`, origin: "you" });
    return `I'm ${me}, ${article(job.role)} ${job.role} at ${job.company}.`;
  }
  if (e) {
    const what = [e.degree, e.field].filter(Boolean).join(" ");
    facts.push({ id: "you-edu", text: `${what || "Graduate"} at ${e.school}${e.endYear ? `, class of ${e.endYear}` : ""}`, origin: "you" });
    return `I'm ${me}, ${what ? `${article(what)} ${what} graduate` : "a graduate"} from ${e.school}${e.endYear ? ` (class of ${e.endYear})` : ""}.`;
  }
  const past = profile.experience[0];
  if (past?.role) {
    facts.push({ id: "you-job", text: `${past.role} at ${past.company}`, origin: "you" });
    return `I'm ${me}; most recently I was ${article(past.role)} ${past.role} at ${past.company}.`;
  }
  if (profile.headline) {
    facts.push({ id: "you-headline", text: profile.headline, origin: "you" });
    return `I'm ${me}, ${lowerFirst(trimEnd(profile.headline))}.`;
  }
  return `I'm ${me}.`;
}

function yearOf(period: string | null): string | null {
  const years = period?.match(/\b(19|20)\d{2}\b/g);
  return years ? years[years.length - 1] : null;
}

function connectionLine(r: Reason, input: ComposeInput, year: number, facts: FactRef[]): string | null {
  const { profile, person, company, variant } = input;
  const you = studying(profile, year) ? "student" : "alum";
  switch (r.kind) {
    case "school": {
      const school = profile.education.find((e) => person.education.some((t) => t.schoolId && t.schoolId === e.schoolId));
      const theirs = person.education.find((t) => t.schoolId === school?.schoolId);
      if (!school || !theirs) return null;
      facts.push({ id: "them-school", text: r.theirFact, origin: "them", source: r.source });
      const when = theirs.endYear ? ` (class of ${theirs.endYear})` : "";
      return pick(
        [
          `I noticed you also studied at ${school.school}${when}, so I hoped a note from a fellow ${you} would be welcome.`,
          `We share ${school.school}: you studied there${when}, and I'm ${article(you)} ${you} too.`,
          `As a fellow ${school.school} ${you}, I wanted to reach out to you directly.`,
        ],
        variant,
      );
    }
    case "school-group": {
      const mine = profile.education.find((e) => e.group);
      const theirs = person.education.find((t) => t.group === mine?.group);
      if (!mine || !theirs) return null;
      facts.push({ id: "them-school", text: r.theirFact, origin: "them", source: r.source });
      const noun = GROUP_NOUN[mine.group ?? ""] ?? `${mine.group} ${you}`;
      const where = studying(profile, year) ? `I'm at ${mine.school}` : `I studied at ${mine.school}`;
      return pick(
        [
          `As a fellow ${noun} (${where}), I noticed you studied at ${theirs.school}.`,
          `I noticed you studied at ${theirs.school}; ${where}, so I hoped a note from a fellow ${noun} would be welcome.`,
        ],
        variant,
      );
    }
    case "company": {
      const job = profile.experience.find((j) => person.experience.some((x) => x.companyKey === j.companyKey));
      if (!job) return null;
      facts.push({ id: "them-company", text: r.theirFact, origin: "them", source: r.source });
      facts.push({ id: "you-company", text: r.userFact, origin: "you" });
      const intern = /intern/i.test(job.role ?? "");
      const when = yearOf(job.period);
      return pick(
        [
          `I saw that you worked at ${job.company} before ${company.name}; I ${intern ? "interned" : "worked"} there too${when ? ` in ${when}` : ""}.`,
          `We have ${job.company} in common: you were there before starting ${company.name}, and I ${intern ? "interned" : "worked"} there${when ? ` in ${when}` : ""}.`,
        ],
        variant,
      );
    }
    case "worked-there": {
      const job = profile.experience.find((j) => r.userFact.includes(j.company));
      facts.push({ id: "you-company", text: r.userFact, origin: "you" });
      return `I ${/intern/i.test(job?.role ?? "") ? "interned" : "worked"} at ${company.name}${job?.role ? ` as ${article(job.role)} ${job.role}` : ""}, and I'd love to come back.`;
    }
    case "hometown": {
      if (!person.hometown) return null;
      facts.push({ id: "them-hometown", text: r.theirFact, origin: "them", source: r.source });
      facts.push({ id: "you-hometown", text: r.userFact, origin: "you" });
      return r.label.includes(person.hometown.state ?? "§")
        ? `I also saw that you're from ${person.hometown.place}; I grew up in ${profile.hometown}.`
        : `I also saw that you're from ${person.hometown.place}, which is where I grew up.`;
    }
    case "stack": {
      const mine = new Set(profile.skills.map((s) => s.toLowerCase()));
      const shared = company.techStack.slice(0, 4).filter((s) => mine.has(s.toLowerCase())).slice(0, 3);
      if (!shared.length) return null;
      facts.push({ id: "co-stack", text: r.theirFact, origin: "company", source: r.source });
      const langs = shared.length === 1 ? shared[0] : `${shared.slice(0, -1).join(", ")} and ${shared[shared.length - 1]}`;
      return pick(
        [
          `${company.name}'s public repos are largely ${langs}, ${shared.length === 1 ? "which is" : "all"} on my CV.`,
          `I noticed ${company.name}'s open-source code is mostly ${langs}, which is what I write day to day.`,
        ],
        variant,
      );
    }
    case "sector": {
      facts.push({ id: "you-sector", text: r.userFact, origin: "you" });
      const sector = SECTOR_PHRASE[company.sector];
      return pick([`I want to work in ${sector}, which is why ${company.name} stood out to me.`, `${company.name} stood out because I want to build in ${sector}.`], variant);
    }
    default:
      return null;
  }
}

function bestProject(profile: Profile, company: Company) {
  const stack = new Set(company.techStack.map((s) => s.toLowerCase()));
  let best: { score: number; p: Profile["projects"][number] } | null = null;
  for (const p of profile.projects) {
    if (!p.description) continue;
    let score = p.tech.filter((t) => stack.has(t.toLowerCase())).length * 2;
    if (findSectors(`${p.name} ${p.description}`).some((s) => company.sectors.includes(s))) score += 3;
    if (!best || score > best.score) best = { score, p };
  }
  return best?.p ?? null;
}

function shorten(text: string, words = 26): string {
  const clean = trimEnd(text.replace(/\s+/g, " "));
  const parts = clean.split(" ");
  if (parts.length <= words) return clean;
  const cut = parts.slice(0, words).join(" ");
  const comma = cut.lastIndexOf(",");
  return (comma > 40 ? cut.slice(0, comma) : cut).replace(/[,;:]$/, "");
}

function credibilityLine(input: ComposeInput, facts: FactRef[]): string | null {
  const { profile, company } = input;
  const project = bestProject(profile, company);
  if (project) {
    facts.push({ id: "you-project", text: `${project.name}: ${project.description}`, origin: "you" });
    const desc = shorten(project.description.split(/(?<=\.)\s/)[0] ?? project.description);
    const rawFirst = desc.split(/\s+/)[0] ?? "";
    const first = rawFirst.toLowerCase();
    // CV bullets open with a capitalised verb ("Architected …"); subtitles are
    // sentence-cased noun phrases and hyphenated adjectives ("Self-hosted") are not verbs.
    // "Distributed rate limiter" is an adjective, "Automated the deploys" a verb.
    const second = desc.split(/\s+/)[1] ?? "";
    const adjective = ADJECTIVE_ED.has(first) && !/^(a|an|the|my|our|their|its|this|these|\d)/i.test(second);
    if (/^(Built|Wrote|Made|Led|Ran|Won|Shipped)$/.test(rawFirst) || (/^[A-Z][a-z]+ed$/.test(rawFirst) && !adjective)) {
      return `Recently I worked on ${project.name}: I ${lowerFirst(desc)}.`;
    }
    const noun = /^(a|an|the)$/.test(first) ? lowerFirst(desc) : `${article(first)} ${lowerFirst(desc)}`;
    return `Recently I built ${project.name}, ${noun}.`;
  }
  const job = profile.experience[0];
  if (job?.role) {
    facts.push({ id: "you-job", text: `${job.role} at ${job.company}`, origin: "you" });
    return `Most recently I was ${article(job.role)} ${job.role} at ${job.company}.`;
  }
  return null;
}

function askLine(input: ComposeInput): string {
  const { profile, person, company, tone } = input;
  const start = profile.goal.start ? ` from ${profile.goal.start}` : "";
  const role = { engineering: "engineering", product: "product", design: "design", data: "data", growth: "growth", any: "" }[profile.goal.role];
  const kind =
    profile.goal.type === "internship"
      ? `${role ? `${article(role)} ${role} ` : "an "}internship`
      : profile.goal.type === "full-time"
        ? `a full-time ${role ? `${role} ` : ""}role`
        : `${role ? `${article(role)} ${role} ` : "a "}role (internship or full-time)`;
  const want = `I'm looking for ${kind}${start}, and I'd love to do that at ${company.name}.`;
  const technical = person.technical || /cto|tech|engineering/i.test(person.role);
  const request =
    tone === "direct"
      ? `Are you open to a 15-minute call in the next couple of weeks?`
      : tone === "formal"
        ? `Would you be willing to spare 15 minutes for a call at your convenience?`
        : technical
          ? `Would you be open to a 15-minute chat, or could you point me to the right person on your engineering team?`
          : `Would you be open to a 15-minute call? If someone else handles hiring, a pointer would mean a lot.`;
  return `${want} ${request}`;
}

// A pull request on the company's own repo is the strongest proof there is,
// so it replaces the project line.
function contributionLine(input: ComposeInput, facts: FactRef[]): string | null {
  const c = input.profile.contributions?.find((x) => x.companyId === input.company.id);
  if (!c) return null;
  facts.push({ id: "you-contribution", text: `Pull request ${c.repo}#${c.number}: ${c.title}`, origin: "you", source: c.url });
  const repo = c.repo.split("/")[1] ?? c.repo;
  const what = c.title ? `"${trimEnd(c.title)}"` : `#${c.number}`;
  if (c.state === "merged") return `I've already contributed to ${input.company.name}: my pull request ${what} was merged into ${repo} (${c.url}).`;
  if (c.state === "open") return `Before writing, I opened a pull request on ${repo}: ${what} (${c.url}).`;
  return `Earlier I opened a pull request on ${repo}: ${what} (${c.url}).`;
}

function signOff(profile: Profile, tone: Tone, signature?: string): string {
  if (signature?.trim()) return signature.trim();
  const close = tone === "formal" ? "Thank you for your time," : tone === "direct" ? "Thanks," : "Thanks so much,";
  const links = [profile.links.portfolio, profile.links.github, profile.links.linkedin].filter(Boolean).join(" | ");
  return [close, profile.name || "", links].filter(Boolean).join("\n");
}

export function composeEmail(input: ComposeInput, year = 2026): Composed {
  const { profile, person, company, match, tone, length, variant } = input;
  const facts: FactRef[] = [];
  const greeting = tone === "formal" ? `Dear ${person.firstName},` : `Hi ${person.firstName},`;

  const personal = match.reasons.filter((r) => ["school", "school-group", "company", "worked-there", "hometown"].includes(r.kind));
  const general = match.reasons.filter((r) => ["stack", "sector"].includes(r.kind));
  const chosen = personal.length
    ? [...personal.slice(0, length === "short" ? 1 : 2), ...(length === "standard" ? general.slice(0, 1) : [])]
    : general.slice(0, length === "short" ? 1 : 2);

  const lines = chosen.map((r) => connectionLine(r, input, year, facts)).filter(Boolean) as string[];
  const who = whoLine(profile, year, facts);
  const pitch = profile.pitch?.trim() ? trimEnd(profile.pitch) + "." : "";
  const cred = contributionLine(input, facts) ?? (length === "standard" || !lines.length ? credibilityLine(input, facts) : null);

  const paragraphs = [
    greeting,
    [who, length === "standard" ? pitch : ""].filter(Boolean).join(" "),
    lines.join(" "),
    cred ?? "",
    askLine(input),
    signOff(profile, tone, input.signature),
  ].filter((p) => p.trim());

  const top = personal[0] ?? match.reasons[0];
  const conn = subjectConnection(top, profile);
  const who2 = identity(profile, year, { withSchool: top?.kind !== "school" });
  const subject = pick(
    [
      `${conn ? `${conn} | ` : ""}${capital(who2)} interested in ${company.name}`,
      `${capital(who2)} → ${company.name}${conn ? ` (${conn})` : ""}`,
      `Quick question about ${profile.goal.role === "any" ? "joining" : profile.goal.role} at ${company.name}`,
    ],
    variant,
  ).replace(/\s+/g, " ");

  return { subject, body: paragraphs.join("\n\n"), factsUsed: dedupe(facts) };
}

function subjectConnection(top: Reason | undefined, profile: Profile): string {
  if (!top) return "";
  switch (top.kind) {
    case "school":
      return `${profile.education.find((e) => e.schoolId && top.label.startsWith(e.school))?.school ?? top.label.replace(/ alum$/, "")} connection`;
    case "company":
      return `${top.label.replace(/^Both ex-/, "Ex-")} connection`;
    case "hometown":
      return `${top.label.replace(/^Both from /, "")} connection`;
    case "school-group":
      return top.label;
    case "worked-there":
      return top.label;
    default:
      return "";
  }
}

function capital(s: string) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

function dedupe(facts: FactRef[]): FactRef[] {
  const seen = new Set<string>();
  return facts.filter((f) => (seen.has(f.id) ? false : (seen.add(f.id), true)));
}

// nudge: no reply yet. reply: they wrote back. thanks: after the call.
export type FollowUpKind = "nudge" | "reply" | "thanks";

export function composeFollowUp(profile: Profile, person: Person, company: Company, subject: string, tone: Tone, kind: FollowUpKind = "nudge"): { subject: string; body: string } {
  const me = firstName(profile.name);
  const greeting = tone === "formal" ? `Dear ${person.firstName},` : `Hi ${person.firstName},`;
  const line = {
    nudge: `Just bumping this up in case it got buried. I'd still love to talk about joining ${company.name}, even a 10-minute call would help.`,
    reply: `Thank you for getting back to me. I'd be glad to find a time that suits you; my schedule is flexible over the next two weeks, and I'm happy to share more about my work beforehand if that helps.`,
    thanks: `Thank you for taking the time to talk. I enjoyed learning more about ${company.name}, and I'm happy to share anything else that would help.`,
  }[kind];
  const body = [greeting, line, tone === "formal" ? `Thank you,\n${profile.name}` : `Thanks,\n${me}`].join("\n\n");
  return { subject: subject.startsWith("Re:") ? subject : `Re: ${subject}`, body };
}

// ------------------------------------------------------------ truth check

export type TruthIssue = { kind: "school" | "company" | "number" | "name"; text: string; message: string };

const COMMON = new Set(
  ("Hi Hello Dear Thanks Thank Best Regards Cheers Warm Sincerely I I'm I've I'd I'll We You Your My Recently Most Would Are If As " +
    "GitHub LinkedIn Portfolio Email Monday Tuesday Wednesday Thursday Friday Saturday Sunday January February March April May June " +
    "July August September October November December India Indian Also Just Quick Question Re Fellow Open Source CS IT ECE EE AI ML " +
    "B.Tech M.Tech MBA PhD BCA MCA B.E. Class Engineering Student Intern SDE CTO CEO COO CPO Co-founder Founder The This That " +
    "IITian NITian IIIT IIM DU CV Resume").split(" "),
);

export function knownTexts(profile: Profile, person: Person, company: Company): string {
  return [
    profile.name, profile.headline, profile.pitch, profile.hometown, profile.activities, profile.cvText,
    ...(profile.contributions ?? []).map((c) => `${c.repo} ${c.number} ${c.title}`),
    ...profile.education.map((e) => `${e.school} ${e.degree} ${e.field} ${e.startYear} ${e.endYear}`),
    ...profile.experience.map((e) => `${e.company} ${e.role} ${e.period}`),
    ...profile.projects.map((p) => `${p.name} ${p.description} ${p.tech.join(" ")}`),
    ...profile.skills, ...profile.achievements, ...profile.interests, profile.goal.start,
    person.name, person.role, person.hometown?.place ?? "",
    ...person.education.map((e) => `${e.school} ${e.degree} ${e.field} ${e.endYear}`),
    ...person.experience.map((e) => `${e.company} ${e.role}`),
    ...person.facts.map((f) => f.text),
    company.name, company.oneLiner, company.hq, company.city ?? "", String(company.founded ?? ""),
    ...company.techStack, company.github?.org ?? "", ...(company.github?.topRepos.map((r) => `${r.name} ${r.stars}`) ?? []),
    ...Object.values(SECTORS),
  ].join(" \n ");
}

export function truthCheck(rawText: string, profile: Profile, person: Person, company: Company): TruthIssue[] {
  const text = rawText.replace(/(https?:\/\/|www\.)\S+/gi, " ").replace(/\S+@\S+\.\S+/g, " ");
  const known = knownTexts(profile, person, company);
  const knownLower = known.toLowerCase();
  const issues: TruthIssue[] = [];
  const seen = new Set<string>();
  // One issue per term: a company flagged as a company is not flagged again as a name.
  const add = (i: TruthIssue) => {
    const key = i.text.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      issues.push(i);
    }
  };

  const knownSchools = new Set(findSchools(known).map((s) => s.id));
  for (const s of findSchools(text)) {
    if (!knownSchools.has(s.id)) add({ kind: "school", text: s.name, message: `${s.name} isn't in your profile or ${person.firstName}'s record.` });
  }
  const knownCompanies = new Set(findKnownCompanies(known));
  for (const c of findKnownCompanies(text)) {
    if (!knownCompanies.has(c)) add({ kind: "company", text: c, message: `${c} isn't in your profile or ${person.firstName}'s record.` });
  }
  for (const m of text.matchAll(/\b\d[\d,.]*\+?%?/g)) {
    const n = m[0].replace(/[.,]+$/, "");
    if (n === "15" || n === "10" || n.length < 2) continue;
    if (!knownLower.includes(n.toLowerCase())) add({ kind: "number", text: n, message: `"${n}" doesn't appear in any fact we have.` });
  }
  for (const m of text.matchAll(/(?<![.!?]\s|^|\n)\b([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)*)/g)) {
    const phrase = m[1];
    const words = phrase.split(/\s+/).filter((w) => !COMMON.has(w));
    if (!words.length) continue;
    if (words.every((w) => knownLower.includes(w.toLowerCase()))) continue;
    add({ kind: "name", text: phrase, message: `"${phrase}" isn't in your profile or their record. Double-check it.` });
  }
  return issues;
}
