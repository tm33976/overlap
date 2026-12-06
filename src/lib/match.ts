import { SECTORS, SECTOR_PHRASE, companyKey, resolvePlace } from "./normalize";
import type { Company, Database, Match, Person, Profile, Reason } from "./types";

// Weights are points, not percentages: a shared school beats a shared stack,
// which beats a shared city. The final score squashes the sum into 0-100.
export const WEIGHTS = {
  school: 40,
  company: 34,
  hometownCity: 16,
  hometownState: 10,
  workedThere: 20,
  schoolGroup: 12,
  sectorPrimary: 14,
  sectorSecondary: 8,
  role: 10,
  stackPerSkill: 6,
  stackMax: 18,
  oss: 5,
  city: 6,
  stage: 4,
} as const;

const PERSONAL: Reason["kind"][] = ["school", "company", "hometown", "worked-there", "school-group"];

const GROUP_LABEL: Record<string, string> = {
  IIT: "Fellow IITian",
  NIT: "NIT network",
  IIIT: "IIIT network",
  IIM: "IIM network",
  DU: "Delhi University",
};

function list(items: string[]): string {
  if (items.length <= 1) return items[0] ?? "";
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

const withArticle = (noun: string) => `${/^[aeiou]/i.test(noun) ? "an" : "a"} ${noun}`;

export function reasonsFor(profile: Profile, person: Person, company: Company): Reason[] {
  const reasons: Reason[] = [];

  // Shared school (strongest), else same school network.
  let schoolDone = false;
  for (const mine of profile.education) {
    if (!mine.schoolId || schoolDone) continue;
    const theirs = person.education.find((e) => e.schoolId === mine.schoolId);
    if (theirs) {
      schoolDone = true;
      reasons.push({
        kind: "school",
        label: `${mine.school} alum`,
        detail: `You both studied at ${mine.school}${theirs.endYear ? ` (they graduated in ${theirs.endYear})` : ""}.`,
        weight: WEIGHTS.school,
        userFact: `${[mine.degree, mine.field].filter(Boolean).join(" ") || "Studied"} at ${mine.school}`,
        theirFact: `${[theirs.degree, theirs.field].filter(Boolean).join(" ") || "Studied"} at ${theirs.school}`,
        source: theirs.source,
      });
    }
  }
  if (!schoolDone) {
    for (const mine of profile.education) {
      if (!mine.group || mine.group === "BITS") continue;
      const theirs = person.education.find((e) => e.group === mine.group && e.schoolId !== mine.schoolId);
      if (theirs) {
        reasons.push({
          kind: "school-group",
          label: GROUP_LABEL[mine.group] ?? `${mine.group} network`,
          detail: `You're at ${mine.school}; they studied at ${theirs.school}.`,
          weight: WEIGHTS.schoolGroup,
          userFact: `Studied at ${mine.school}`,
          theirFact: `Studied at ${theirs.school}`,
          source: theirs.source,
        });
        break;
      }
    }
  }

  // Shared employer, or you already worked at their company.
  const theirCompanyKey = companyKey(company.name);
  for (const job of profile.experience) {
    if (job.companyKey === theirCompanyKey) {
      reasons.push({
        kind: "worked-there",
        label: `Worked at ${company.name}`,
        detail: `You were ${job.role ? withArticle(job.role) : "on the team"} at ${company.name}.`,
        weight: WEIGHTS.workedThere,
        userFact: `${job.role ?? "Worked"} at ${job.company}`,
        theirFact: `${person.role} at ${company.name}`,
      });
      continue;
    }
    const theirs = person.experience.find((x) => x.companyKey === job.companyKey);
    if (theirs && !reasons.some((r) => r.kind === "company")) {
      reasons.push({
        kind: "company",
        label: `Both ex-${job.company}`,
        detail: `You were ${job.role ? `${withArticle(job.role)} at` : "at"} ${job.company}; they worked there${theirs.role ? ` as ${theirs.role}` : ""} before ${company.name}.`,
        weight: WEIGHTS.company,
        userFact: `${job.role ?? "Worked"} at ${job.company}`,
        theirFact: `${theirs.role ?? "Worked"} at ${theirs.company}`,
        source: theirs.source,
      });
    }
  }

  // Hometown: same city beats same state.
  if (person.hometown && profile.hometown) {
    const mine = resolvePlace(profile.hometown);
    const theirs = resolvePlace(person.hometown.place);
    const state = mine.state ?? profile.homeState;
    if (mine.city && theirs.city && mine.city === theirs.city) {
      reasons.push({
        kind: "hometown",
        label: `Both from ${mine.city}`,
        detail: `You grew up in ${profile.hometown}; ${person.firstName} is from ${person.hometown.place}.`,
        weight: WEIGHTS.hometownCity,
        userFact: `Grew up in ${profile.hometown}`,
        theirFact: `From ${person.hometown.place}`,
        source: person.hometown.source,
      });
    } else if (state && (theirs.state ?? person.hometown.state) === state) {
      reasons.push({
        kind: "hometown",
        label: `Both from ${state}`,
        detail: `You grew up in ${profile.hometown}; ${person.firstName} is from ${person.hometown.place}.`,
        weight: WEIGHTS.hometownState,
        userFact: `Grew up in ${profile.hometown}`,
        theirFact: `From ${person.hometown.place}`,
        source: person.hometown.source,
      });
    }
  }

  // Sector you asked for.
  if (profile.sectors.includes(company.sector)) {
    reasons.push({
      kind: "sector",
      label: SECTORS[company.sector],
      detail: `You want to work in ${SECTOR_PHRASE[company.sector]}. ${company.name}: ${company.oneLiner.replace(/\.?$/, ".")}`,
      weight: WEIGHTS.sectorPrimary,
      userFact: `Interested in ${SECTORS[company.sector]}`,
      theirFact: company.oneLiner,
    });
  } else {
    const secondary = company.sectors.find((s) => profile.sectors.includes(s));
    if (secondary) {
      reasons.push({
        kind: "sector",
        label: SECTORS[secondary],
        detail: `You picked ${SECTOR_PHRASE[secondary]}, which is part of what ${company.name} does.`,
        weight: WEIGHTS.sectorSecondary,
        userFact: `Interested in ${SECTORS[secondary]}`,
        theirFact: company.oneLiner,
      });
    }
  }

  // Their public stack vs your skills.
  const mineSkills = new Set(profile.skills.map((s) => s.toLowerCase()));
  const shared = company.techStack.filter((s) => mineSkills.has(s.toLowerCase()));
  if (shared.length) {
    reasons.push({
      kind: "stack",
      label: `Uses ${shared.slice(0, 2).join(" + ")}`,
      detail: `${company.name}'s public GitHub is mostly ${list(company.techStack.slice(0, 3))}; you list ${list(shared.slice(0, 3))}.`,
      weight: Math.min(WEIGHTS.stackMax, shared.length * WEIGHTS.stackPerSkill),
      userFact: `Skills: ${shared.join(", ")}`,
      theirFact: `GitHub languages: ${company.techStack.join(", ")}`,
      source: company.github?.url,
    });
  }

  // Open source you could contribute to.
  if (company.github && company.github.totalStars >= 1000 && (profile.links.github || /open[\s-]?source/i.test(profile.interests.join(" ") + profile.activities))) {
    const repo = company.github.topRepos[0];
    if (repo) {
      reasons.push({
        kind: "oss",
        label: "Open source",
        detail: `${repo.name} is public (${repo.stars.toLocaleString("en-IN")} stars), so you can show work on their own code.`,
        weight: WEIGHTS.oss,
        userFact: profile.links.github ? `GitHub: ${profile.links.github}` : "Into open source",
        theirFact: `${company.github.org}/${repo.name}`,
        source: repo.url,
      });
    }
  }

  // Right person for the role you want.
  const role = person.role.toLowerCase();
  const goal = profile.goal.role;
  if (goal === "engineering" && (person.technical || /cto|engineering|technology|tech/.test(role))) {
    reasons.push({ kind: "role", label: "Technical founder", detail: `${person.role}: closest to the engineering team you'd join.`, weight: WEIGHTS.role, userFact: "Looking for an engineering role", theirFact: person.role });
  } else if ((goal === "product" || goal === "design") && /product|cpo|design/.test(role)) {
    reasons.push({ kind: "role", label: "Runs product", detail: `${person.role}: owns the product team.`, weight: WEIGHTS.role, userFact: `Looking for a ${goal} role`, theirFact: person.role });
  } else if (goal === "data" && (person.technical || /data|ai|research|cto/.test(role))) {
    reasons.push({ kind: "role", label: "Technical founder", detail: `${person.role}: closest to data and ML work.`, weight: WEIGHTS.role, userFact: "Looking for a data role", theirFact: person.role });
  } else if (goal === "growth" && /ceo|coo|growth|business|operations/.test(role)) {
    reasons.push({ kind: "role", label: "Runs the business", detail: `${person.role}: owns growth and go-to-market.`, weight: WEIGHTS.role - 2, userFact: "Looking for a growth role", theirFact: person.role });
  } else if (goal === "any" && /ceo/.test(role)) {
    reasons.push({ kind: "role", label: "CEO", detail: `${person.role}: decides where new people fit.`, weight: 5, userFact: "Open to any role", theirFact: person.role });
  }

  if (company.city && profile.cities.includes(company.city)) {
    reasons.push({ kind: "city", label: company.city, detail: `Based in ${company.city}, one of your preferred cities.`, weight: WEIGHTS.city, userFact: `Prefers ${company.city}`, theirFact: `HQ: ${company.hq}` });
  }

  if (company.founded && company.founded >= 2019) {
    reasons.push({ kind: "stage", label: "Early team", detail: `Founded ${company.founded}; founders at this stage often still hire directly.`, weight: WEIGHTS.stage, userFact: "Early in your career", theirFact: `Founded ${company.founded}` });
  }

  return reasons.sort((a, b) => b.weight - a.weight);
}

export function scoreOf(reasons: Reason[], company: Company): number {
  const sum = reasons.reduce((s, r) => s + r.weight, 0) + company.fit.score * 1.5;
  return Math.round(100 * (1 - Math.exp(-sum / 55)));
}

export function connectionOf(reasons: Reason[]): string {
  const personal = reasons.find((r) => PERSONAL.includes(r.kind));
  return (personal ?? reasons[0])?.label ?? "Fits your interests";
}

export function rankPeople(profile: Profile, db: Database, { includeAll = false }: { includeAll?: boolean } = {}): Match[] {
  const companies = new Map(db.companies.map((c) => [c.id, c]));
  const out: Match[] = [];
  for (const person of db.people) {
    const company = companies.get(person.companyId);
    if (!company) continue;
    if (!includeAll && (!person.current || !company.recommendable)) continue;
    const reasons = reasonsFor(profile, person, company);
    out.push({ personId: person.id, score: scoreOf(reasons, company), reasons, connection: connectionOf(reasons) });
  }
  return out.sort((a, b) => b.score - a.score || a.personId.localeCompare(b.personId));
}

export function emptyProfile(): Profile {
  return {
    name: "",
    email: "",
    phone: "",
    headline: "",
    education: [],
    experience: [],
    skills: [],
    projects: [],
    achievements: [],
    links: {},
    hometown: "",
    homeState: null,
    activities: "",
    interests: [],
    sectors: [],
    cities: [],
    goal: { role: "engineering", type: "either", start: "" },
    pitch: "",
    cvText: "",
    cvFileName: null,
  };
}
