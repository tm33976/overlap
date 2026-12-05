import { canonicalSkill, companyDisplay, companyKey, resolveSchool } from "../normalize";
import type { Profile } from "../types";

export type Extracted = {
  name?: string;
  education?: { school?: string; degree?: string; field?: string; startYear?: number; endYear?: number }[];
  experience?: { company?: string; role?: string; period?: string }[];
  skills?: string[];
  projects?: { name?: string; description?: string; tech?: string[] }[];
  achievements?: string[];
  interests?: string[];
};

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const year = (v: unknown) => (typeof v === "number" && v > 1980 && v < 2040 ? v : null);

// Model output only fills gaps and adds entries the rules missed; anything
// the user already has stays as it is.
export function mergeExtracted(profile: Profile, x: Extracted, cvText: string): Profile {
  const inCv = (s: string) => s.length > 1 && cvText.toLowerCase().includes(s.toLowerCase().slice(0, 24));
  const next: Profile = { ...profile };
  if (!next.name && str(x.name) && inCv(str(x.name))) next.name = str(x.name);

  const edu = [...next.education];
  for (const e of x.education ?? []) {
    const school = str(e.school);
    if (!school || !inCv(school)) continue;
    const s = resolveSchool(school);
    if (edu.some((d) => (s && d.schoolId === s.id) || d.school.toLowerCase() === school.toLowerCase())) continue;
    edu.push({ school: s?.name ?? school, schoolId: s?.id ?? null, group: s?.group ?? null, degree: str(e.degree) || null, field: str(e.field) || null, startYear: year(e.startYear), endYear: year(e.endYear) });
  }
  next.education = edu.slice(0, 4);

  const exp = [...next.experience];
  for (const e of x.experience ?? []) {
    const company = str(e.company);
    if (!company || !inCv(company)) continue;
    const key = companyKey(company);
    if (exp.some((d) => d.companyKey === key)) continue;
    exp.push({ company: companyDisplay(company), companyKey: key, role: str(e.role) || null, period: str(e.period) || null });
  }
  next.experience = exp.slice(0, 6);

  const skills = new Set(next.skills);
  for (const s of x.skills ?? []) if (str(s) && inCv(str(s))) skills.add(canonicalSkill(str(s)));
  next.skills = [...skills].slice(0, 40);

  const projects = [...next.projects];
  for (const p of x.projects ?? []) {
    const name = str(p.name);
    if (!name || !inCv(name) || projects.some((q) => q.name.toLowerCase() === name.toLowerCase())) continue;
    projects.push({ name, description: str(p.description).slice(0, 200), tech: (p.tech ?? []).map(str).filter(Boolean).map(canonicalSkill).slice(0, 8) });
  }
  next.projects = projects.slice(0, 5);

  if (!next.achievements.length) next.achievements = (x.achievements ?? []).map(str).filter((a) => a && inCv(a)).slice(0, 5);
  const interests = new Set(next.interests);
  for (const i of x.interests ?? []) if (str(i)) interests.add(str(i));
  next.interests = [...interests].slice(0, 10);
  return next;
}
