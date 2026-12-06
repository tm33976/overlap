import type { Profile, ProfileEducation, ProfileExperience, Project } from "../types";
import {
  companyDisplay,
  companyKey,
  findSchools,
  isOngoing,
  findSectors,
  findSkills,
  resolvePlace,
  resolveSchool,
  type Sector,
} from "../normalize";

type SectionName =
  | "header"
  | "summary"
  | "education"
  | "experience"
  | "projects"
  | "skills"
  | "achievements"
  | "positions"
  | "interests"
  | "certifications"
  | "other";

const SECTION_HEADERS: [SectionName, RegExp][] = [
  ["education", /^(education(al)?( background| qualifications| details)?|academics?( background| details| qualifications)?|qualifications|scholastic( profile)?)$/i],
  ["experience", /^((work|professional|industry|relevant)\s+experience|experience|employment( history)?|internships?|work history|experience\s*&\s*internships?)$/i],
  ["projects", /^((personal|academic|key|selected|technical|side|notable)\s+)?projects?$/i],
  ["skills", /^((technical|key|core)\s+)?(skills|skill set|skills\s*(&|and)\s*(tools|technologies|interests)|technologies|tech stack|tools|core competencies)$/i],
  ["achievements", /^(achievements?|awards?|honou?rs?|accomplishments|competitions|scholastic achievements)(\s*(&|and|,)\s*[a-z ]{3,30})?$/i],
  ["positions", /^(positions? of responsibility|leadership(\s*(&|and)\s*[a-z ]{3,30})?|extra[\s-]?curricular( activities)?|activities|volunteer(ing)?|clubs?( and societies)?|community)$/i],
  ["interests", /^(interests|hobbies|hobbies\s*(&|and)\s*interests|personal interests)$/i],
  ["certifications", /^(certifications?|courses|relevant coursework|coursework|online courses)$/i],
  ["summary", /^(summary|profile|professional summary|about( me)?|objective|career objective)$/i],
];

// Includes symbol-font bullets that PDFs emit as private-use characters.
const BULLET = /^[\s•\-–—*▪◦●○■□➢►✓·\uf0b7\uf0a7\uf076\uf0d8\uf0fc\uf0a8\u2043\u2219]+/;
const BULLET_START = /^\s*[•\-–—*▪◦●○■□➢►✓·\uf0b7\uf0a7\uf076\uf0d8\uf0fc\uf0a8\u2043\u2219]/;
const MONTH_TAIL = /\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?(\s.*)?$/i;

// "E XPERIENCE" / "T USHAR M ISHRA": small caps split into a capital plus the
// rest. Only touches lines with no lowercase letters.
function fixSmallCaps(line: string): string {
  if (/[a-z]/.test(line) || !/\b[A-Z] [A-Z]{2,}\b/.test(line)) return line;
  return line.replace(/\b([A-Z]) ([A-Z]{2,})\b/g, "$1$2");
}
const DATE_RANGE =
  /((jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s*'?\d{2,4}|\b(19|20)\d{2}\b)\s*[-–—to]+\s*((jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s*'?\d{2,4}|\b(19|20)\d{2}\b|present|current|now|ongoing|till date)/i;
const ROLE_WORDS =
  /\b(intern(ship)?|engineer(ing)?|developer|sde|swe|analyst|associate|manager|lead|founder|co-?founder|designer|scientist|researcher|consultant|fellow|trainee|member|head|director|president|volunteer|contributor|mentor|teaching assistant|apprentice|architect|specialist|executive|coordinator|officer|freelance(r)?)\b/i;
const DEGREE_RE =
  /\b(b\.?\s?tech|b\.?\s?e\.?(?=\s|,|$)|bachelor of (technology|engineering|science|arts|commerce|computer applications|design)|b\.?\s?sc|bca|b\.?\s?com|b\.?\s?des|b\.?\s?arch|m\.?\s?tech|m\.?\s?e\.?(?=\s|,|$)|master of (technology|engineering|science|business administration|computer applications|design)|m\.?\s?sc|mca|mba|pgdm|m\.?\s?s\.?(?=\s|,|$)|ph\.?\s?d|dual degree|integrated m\.?\s?tech|class\s*(xii|x|12|10)(th)?|senior secondary|higher secondary|hsc|ssc|cbse|icse)\b/i;
const FIELD_RE =
  /\b(computer science( (and|&) engineering)?|cse|information technology|electronics( (and|&) communication)?( engineering)?|ece|electrical( (and|&) electronics)?( engineering)?|eee|mechanical( engineering)?|civil( engineering)?|chemical( engineering)?|mathematics( (and|&) computing)?|data science|artificial intelligence( (and|&) (machine learning|data science))?|ai\s*(&|and)\s*ml|engineering physics|physics|economics|commerce|design|aerospace( engineering)?|biotechnology|instrumentation|production( engineering)?|metallurgical( engineering)?)\b/i;
const YEAR_RE = /\b(19|20)\d{2}\b/g;

const CITY_ONLY = /^(bengaluru|bangalore|mumbai|delhi|new delhi|gurugram|gurgaon|noida|pune|hyderabad|chennai|kolkata|remote|india|on-?site|hybrid)$/i;

export type ParsedCv = Pick<
  Profile,
  "name" | "email" | "phone" | "headline" | "education" | "experience" | "skills" | "projects" | "achievements" | "links" | "interests" | "sectors"
> & { sectionsFound: SectionName[]; warnings: string[] };

function clean(line: string): string {
  return line.replace(BULLET, "").replace(/\s+/g, " ").trim();
}

function headerOf(line: string): SectionName | null {
  const l = line.replace(/[:|_\-–—]+$/g, "").replace(/\s+/g, " ").trim();
  if (l.length > 42 || l.length < 3) return null;
  for (const [name, re] of SECTION_HEADERS) if (re.test(l)) return name;
  return null;
}

export function splitSections(text: string): Map<SectionName, string[]> {
  const sections = new Map<SectionName, string[]>();
  let current: SectionName = "header";
  for (const raw of text.split(/\r?\n/)) {
    if (!raw.trim()) continue;
    const h = headerOf(raw.trim());
    if (h) {
      current = h;
      if (!sections.has(h)) sections.set(h, []);
      continue;
    }
    if (!sections.has(current)) sections.set(current, []);
    sections.get(current)!.push(raw.trim());
  }
  return sections;
}

function findName(header: string[], all: string[]): string {
  const pool = [...header.slice(0, 6), ...all.slice(0, 4)];
  for (const line of pool) {
    const l = clean(line);
    if (/[@\d]|https?:|www\.|linkedin|github|\|/i.test(l)) continue;
    const words = l.split(" ");
    if (words.length < 2 || words.length > 4) continue;
    if (!words.every((w) => /^[A-Za-z][A-Za-z.'-]*$/.test(w))) continue;
    if (headerOf(l) || ROLE_WORDS.test(l) || resolveSchool(l)) continue;
    return words.map((w) => (w === w.toUpperCase() && w.length > 2 ? w[0] + w.slice(1).toLowerCase() : w)).join(" ");
  }
  return "";
}

function findLinks(text: string, extra: string[]): Profile["links"] {
  const withoutEmails = text.replace(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi, " ");
  const all = [...extra, ...(withoutEmails.match(/(https?:\/\/)?(www\.)?[a-z0-9.-]+\.[a-z]{2,}(\/[^\s|,;)]*)?/gi) ?? [])];
  const links: Profile["links"] = {};
  for (const raw of all) {
    // Degrees such as "B.Tech" or "M.Sc" look like domains (.tech is a real TLD).
    if (!/^(https?:\/\/|www\.)/i.test(raw) && raw.split(".")[0].length < 2) continue;
    const url = raw.startsWith("http") ? raw : `https://${raw}`;
    if (/linkedin\.com\/in\//i.test(url) && !links.linkedin) links.linkedin = url.replace(/\/$/, "");
    else if (/github\.com\/[a-z0-9-]+\/?$/i.test(url) && !links.github) links.github = url.replace(/\/$/, "");
    else if (
      !links.portfolio &&
      /\.(vercel\.app|netlify\.app|github\.io|dev|me|io|in|com|tech|site|xyz)(\/|$)/i.test(url) &&
      !/(linkedin|github\.com|gmail|google|leetcode|codeforces|codechef|hackerrank|medium|twitter|x\.com|instagram|youtube|kaggle|coursera|udemy|iit|nit|ac\.in|edu)/i.test(url) &&
      !/@/.test(raw)
    ) {
      links.portfolio = url.replace(/\/$/, "");
    }
  }
  return links;
}

function parseEducation(lines: string[], fallbackText: string): ProfileEducation[] {
  const source = lines.length ? lines : fallbackText.split("\n");
  const out: ProfileEducation[] = [];
  for (let i = 0; i < source.length; i++) {
    const line = clean(source[i]);
    const school = resolveSchool(line);
    let schoolName = school?.name ?? null;
    if (!school && /\b(university|institute|college|school of|iit|nit|iiit|vidyalaya|academy)\b/i.test(line) && line.length < 140) {
      schoolName = line
        .split(/\s[|–—,]\s|\s{2,}|,\s(?=\d)/)[0]
        .replace(DATE_RANGE, "")
        .replace(/\b(19|20)\d{2}\b.*$/, "")
        .replace(MONTH_TAIL, "")
        .trim();
    }
    if (!schoolName || schoolName.length < 4) continue;
    if (out.some((e) => e.school === schoolName)) continue;
    // Look one line either side for degree, field and years, but never across
    // into another school's entry.
    const isSchoolLine = (l?: string) => Boolean(l && (resolveSchool(l) || /\b(university|institute|college|school|vidyalaya)\b/i.test(l)));
    const neighbours = [isSchoolLine(source[i - 1]) ? "" : source[i - 1], line, isSchoolLine(source[i + 1]) ? "" : source[i + 1]];
    const near = neighbours.filter(Boolean).map((l) => clean(l!)).join(" | ");
    const degree = near.match(DEGREE_RE)?.[0] ?? null;
    if (degree && /class|secondary|hsc|ssc|cbse|icse/i.test(degree) && !school) continue;
    const field = near.match(FIELD_RE)?.[0] ?? null;
    const yearText = YEAR_RE.test(line) ? line : near;
    YEAR_RE.lastIndex = 0;
    const years = [...yearText.matchAll(YEAR_RE)].map((m) => Number(m[0])).filter((y) => y > 1980 && y < 2040);
    out.push({
      school: schoolName,
      schoolId: school?.id ?? null,
      group: school?.group ?? null,
      degree: degree ? normaliseDegree(degree) : null,
      field: field ? normaliseField(field) : null,
      startYear: years.length > 1 ? Math.min(...years) : null,
      endYear: years.length ? Math.max(...years) : null,
    });
  }
  if (!out.length) {
    for (const s of findSchools(fallbackText)) {
      out.push({ school: s.name, schoolId: s.id, group: s.group, degree: null, field: null, startYear: null, endYear: null });
    }
  }
  return out.slice(0, 4);
}

function normaliseDegree(d: string): string {
  const x = d.toLowerCase().replace(/\s|\./g, "");
  if (x.startsWith("btech") || x.includes("bacheloroftechnology")) return "B.Tech";
  if (x === "be" || x.includes("bachelorofengineering")) return "B.E.";
  if (x.startsWith("mtech") || x.includes("masteroftechnology") || x.includes("integratedmtech")) return "M.Tech";
  if (x.startsWith("bsc") || x.includes("bachelorofscience")) return "B.Sc";
  if (x.startsWith("msc") || x.includes("masterofscience")) return "M.Sc";
  if (x === "ms") return "MS";
  if (x.includes("mba") || x.includes("businessadministration") || x === "pgdm") return "MBA";
  if (x.startsWith("phd")) return "PhD";
  if (x === "bca" || x.includes("bachelorofcomputerapplications")) return "BCA";
  if (x === "mca" || x.includes("masterofcomputerapplications")) return "MCA";
  if (x.includes("dualdegree")) return "Dual Degree";
  return d.trim();
}

function normaliseField(f: string): string {
  const x = f.toLowerCase();
  if (x === "cse" || x.startsWith("computer science")) return "Computer Science";
  if (x === "ece" || x.startsWith("electronics")) return "Electronics & Communication";
  if (x === "eee" || x.startsWith("electrical")) return "Electrical Engineering";
  if (x.startsWith("information technology")) return "Information Technology";
  if (x.startsWith("mathematics")) return "Mathematics & Computing";
  if (x.startsWith("artificial intelligence") || x.startsWith("ai")) return "AI & ML";
  return f.replace(/\b\w/g, (c) => c.toUpperCase());
}

function splitRoleCompany(line: string): { role: string | null; company: string | null } {
  const noDates = line.replace(DATE_RANGE, " ").replace(/\(\s*\)/g, " ").replace(/\s+/g, " ").trim();
  const at = noDates.match(/^(.*?)\s+(?:at|@)\s+(.+)$/i);
  if (at && ROLE_WORDS.test(at[1])) return { role: at[1].trim(), company: stripLocation(at[2]) };
  const parts = noDates.split(/\s*[|–—•,]\s*|\s+-\s+/).map((p) => p.trim()).filter((p) => p && !CITY_ONLY.test(p));
  if (parts.length >= 2) {
    const roleIdx = parts.findIndex((p) => ROLE_WORDS.test(p));
    if (roleIdx >= 0) {
      const company = parts.find((p, i) => i !== roleIdx && !ROLE_WORDS.test(p) && !resolvePlace(p).city && p.length <= 60);
      return { role: parts[roleIdx], company: company ? stripLocation(company) : null };
    }
  }
  return { role: null, company: null };
}

function stripLocation(s: string): string {
  return s.replace(/\s*\((remote|hybrid|on-?site|[a-z ]+)\)\s*$/i, "").replace(/,\s*(bengaluru|bangalore|mumbai|delhi|pune|hyderabad|chennai|gurugram|noida|remote|india)$/i, "").trim();
}

function parseExperience(lines: string[]): ProfileExperience[] {
  const out: ProfileExperience[] = [];
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    if (BULLET_START.test(raw)) continue;
    const line = clean(raw);
    if (line.length > 120 || /summer of code|gsoc|hackathon/i.test(line)) continue;
    let { role, company } = splitRoleCompany(line);
    if (!role && !company && ROLE_WORDS.test(line) && i + 1 < lines.length) {
      // Two-line layout: "Razorpay        May 2024 – Jul 2024" / "Software Engineering Intern"
      const prev = clean(lines[i - 1] ?? "");
      if (prev && !ROLE_WORDS.test(prev) && prev.length < 70 && !BULLET_START.test(lines[i - 1] ?? "")) {
        role = line.replace(DATE_RANGE, "").trim();
        company = stripLocation(prev.replace(DATE_RANGE, "").trim());
      }
    }
    if (!company || company.length < 2 || /^\d/.test(company)) continue;
    const key = companyKey(company);
    if (!key || out.some((e) => e.companyKey === key)) continue;
    const period = (line.match(DATE_RANGE) ?? (lines[i + 1] ?? "").match(DATE_RANGE))?.[0] ?? null;
    out.push({ company: companyDisplay(company), companyKey: key, role: role ? role.replace(/\s+/g, " ") : null, period });
  }
  return out.slice(0, 6);
}

// "Distributed Webhook Delivery System" -> "distributed webhook delivery system";
// acronyms and mixed-case names (API, BullMQ) stay as written.
function sentenceCase(s: string): string {
  return s
    .split(" ")
    .map((w) => (/^[A-Z][a-z]+$/.test(w) ? w.toLowerCase() : w))
    .join(" ");
}

function parseProjects(lines: string[]): Project[] {
  const out: (Project & { subtitle: string })[] = [];
  let current: (Project & { subtitle: string }) | null = null;
  for (const raw of lines) {
    const isBullet = BULLET_START.test(raw);
    const line = clean(raw);
    if (!line) continue;
    const hasSeparator = /\s[|–—]\s/.test(line);
    const titleLike = !isBullet && /^[A-Z0-9]/.test(line) && !/[.]$/.test(line) && (line.length <= 90 || (hasSeparator && line.length <= 180));
    if (titleLike) {
      const parts = line.split(/\s[|–—]\s|\s{2,}/).map((p) => p.replace(DATE_RANGE, "").trim()).filter(Boolean);
      const title = (parts[0] ?? "").replace(/[:|]+$/, "").trim();
      const second = parts[1] ?? "";
      const subtitle = second && !/[•,]/.test(second) && findSkills(second, { loose: true }).length === 0 && second.split(" ").length >= 2 ? second : "";
      if (title.length >= 3) {
        current = { name: title, description: "", subtitle, tech: findSkills(line, { loose: true }) };
        out.push(current);
        continue;
      }
    }
    if (current && current.description.length < 220) {
      current.description = (current.description ? current.description + " " : "") + line;
      current.tech = [...new Set([...current.tech, ...findSkills(line)])];
    }
  }
  return out
    .filter((p) => p.description || p.subtitle || p.tech.length)
    .map(({ subtitle, ...p }) => ({ ...p, description: subtitle ? `${sentenceCase(subtitle)}. ${firstSentence(p.description)}`.trim() : firstSentence(p.description) }))
    .slice(0, 5);
}

function firstSentence(text: string): string {
  const s = text.split(/(?<=[.!?])\s/)[0] ?? text;
  return s.length > 180 ? s.slice(0, 177).replace(/\s\S*$/, "") + "…" : s;
}

const ACHIEVEMENT_HINT =
  /(hackathon|winner|won|1st|2nd|3rd|first place|finalist|rank|air\s*\d|all india|gold|silver|medal|scholar(ship)?|olympiad|kvpy|gsoc|google summer of code|icpc|codeforces|leetcode|codechef|research paper|published (a )?paper|patent|dean'?s list|top \d+%?)/i;

function parseAchievements(sectionLines: string[], otherLines: string[]): string[] {
  const picked = sectionLines.map(clean).filter((l) => l.length > 8 && l.length < 200);
  if (picked.length) return picked.slice(0, 5);
  return otherLines
    .map(clean)
    .filter((l) => ACHIEVEMENT_HINT.test(l) && l.length < 180 && !/@|\|.*\|/.test(l))
    .slice(0, 4);
}

function parseInterests(lines: string[]): string[] {
  return lines
    .flatMap((l) => clean(l).split(/[,;•|]/))
    .map((s) => s.trim())
    .filter((s) => s.length > 1 && s.length < 40)
    .slice(0, 8);
}

// `year` may be fractional (2026.9 = late 2026); courses are treated as
// ending mid-year, so a 2026 graduate is no longer a student in December.
export function headlineFrom(edu: ProfileEducation[], exp: ProfileExperience[], year: number): string {
  const e = edu.find((x) => x.schoolId) ?? edu[0];
  const studying = e?.endYear && e.endYear + 0.5 >= year;
  const working = exp.length > 0 && isOngoing(exp[0].period, year);
  if (e && (studying || !working)) {
    const what = [e.degree, e.field].filter(Boolean).join(" ") || "student";
    return `${studying ? "" : "Graduate, "}${what}${studying ? " student" : ""} at ${e.school}${e.endYear ? ` (class of ${e.endYear})` : ""}`.replace(/^Graduate, student/, "Graduate");
  }
  const x = exp[0];
  if (x) return `${x.role ?? "Working"} at ${x.company}`;
  return "";
}

export function parseCv(text: string, extraLinks: string[] = [], year = 2026): ParsedCv {
  const normalized = text
    .replace(/\u00a0/g, " ")
    .replace(/[\u200b\ufeff]/g, "")
    .split(/\r?\n/)
    .map(fixSmallCaps)
    .join("\n");
  const sections = splitSections(normalized);
  const allLines = normalized.split(/\r?\n/).filter((l) => l.trim());
  const get = (s: SectionName) => sections.get(s) ?? [];
  const warnings: string[] = [];

  const email = normalized.match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i)?.[0] ?? "";
  const phone = normalized.match(/(\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/)?.[0] ?? "";
  const name = findName(get("header"), allLines);
  const education = parseEducation(get("education"), normalized);
  const experience = parseExperience(get("experience"));
  const projects = parseProjects(get("projects"));
  const skillText = get("skills").join(" \n ");
  const skills = [...new Set([...findSkills(skillText, { loose: true }), ...findSkills(normalized)])];
  const notAchievements = new Set([...get("header"), ...get("experience"), ...get("projects")]);
  const achievements = parseAchievements(get("achievements"), allLines.filter((l) => !notAchievements.has(l.trim())));
  const interests = parseInterests(get("interests"));
  const sectorText = [get("summary").join(" "), projects.map((p) => `${p.name} ${p.description}`).join(" "), interests.join(" "), get("experience").join(" ")].join(" ");
  const sectorCounts = new Map<Sector, number>();
  for (const s of findSectors(sectorText)) sectorCounts.set(s, (sectorCounts.get(s) ?? 0) + 1);
  const sectors = [...sectorCounts.keys()].slice(0, 4);

  if (!name) warnings.push("Couldn't find your name; please add it.");
  if (!education.length) warnings.push("No school found; add it so alumni connections can be found.");
  if (!experience.length && get("experience").length) warnings.push("Experience section found but no roles parsed; add them below.");

  return {
    name,
    email,
    phone,
    headline: headlineFrom(education, experience, year),
    education,
    experience,
    skills,
    projects,
    achievements,
    links: findLinks(normalized, extraLinks),
    interests,
    sectors,
    sectionsFound: [...sections.keys()],
    warnings,
  };
}
