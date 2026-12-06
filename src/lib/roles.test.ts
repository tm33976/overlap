import { describe, expect, it } from "vitest";
import dbJson from "@/data/db.json";
import { composeEmail, composeFollowUp, truthCheck } from "./compose";
import { parseCv } from "./cv/parse";
import { rankPeople } from "./match";
import { isOngoing } from "./normalize";
import { sampleProfile } from "./sample-profile";
import type { Database } from "./types";

const db = dbJson as unknown as Database;

describe("roles in time", () => {
  it("knows when a CV role has ended", () => {
    expect(isOngoing("May 2025 - Jul 2025", 2026.9)).toBe(false);
    expect(isOngoing("Jun 2026 - Present", 2026.9)).toBe(true);
    expect(isOngoing("2024 - 2025", 2026.9)).toBe(false);
    expect(isOngoing("Oct 2026 – Mar 2027", 2026.9)).toBe(true);
    expect(isOngoing(null, 2026.9)).toBe(true);
  });

  it("introduces a graduate by degree, not by an internship that ended", () => {
    const base = sampleProfile();
    const profile = {
      ...base,
      education: base.education.map((e) => ({ ...e, endYear: 2026 })),
      experience: base.experience.map((x) => ({ ...x, period: "May 2025 - Jul 2025" })),
    };
    const match = rankPeople(profile, db)[0];
    const person = db.people.find((p) => p.id === match.personId)!;
    const company = db.companies.find((c) => c.id === person.companyId)!;
    const email = composeEmail({ profile, person, company, match, tone: "warm", length: "standard", variant: 0 }, 2026.9);
    expect(email.body).toMatch(/I'm Aarav, a B\.Tech Computer Science graduate from IIT Bombay \(class of 2026\)\./);
    expect(email.body).not.toMatch(/I'm Aarav, a Software Engineering Intern/);
    expect(email.subject).not.toMatch(/\bintern\b/i);
    expect(truthCheck(`${email.subject}\n${email.body}`, profile, person, company)).toEqual([]);
  }, 30_000);

  it("writes clean English for students and graduates in every variant", () => {
    const student = sampleProfile();
    const graduate = {
      ...student,
      education: student.education.map((e) => ({ ...e, endYear: 2026 })),
      experience: student.experience.map((x) => ({ ...x, period: "May 2025 - Jul 2025" })),
    };
    const problems: string[] = [];
    for (const [label, profile] of [["student", student], ["graduate", graduate]] as const) {
      for (const m of rankPeople(profile, db).slice(0, 12)) {
        const person = db.people.find((p) => p.id === m.personId)!;
        const company = db.companies.find((c) => c.id === person.companyId)!;
        for (const tone of ["warm", "direct", "formal"] as const) {
          for (const length of ["short", "standard"] as const) {
            for (const variant of [0, 1, 2]) {
              const e = composeEmail({ profile, person, company, match: m, tone, length, variant }, 2026.9);
              const text = `${e.subject}\n${e.body}`;
              const bad = text.match(/\ba (?!uni|use|eu|one)[aeiou]\w*|\ban (?![aeiou]|hour|MBA|M\.)[b-df-hj-np-tv-z]\w*| {2,}| [.,;:!?]|\bundefined\b|\bnull\b/gi);
              if (bad) problems.push(`${label} · ${person.name} · ${tone}/${length}/${variant}: ${[...new Set(bad)].join(" | ")}`);
              if (label === "graduate" && /I'm at |student at|graduating in/.test(text)) problems.push(`graduate written as a student · ${person.name} · ${tone}/${length}/${variant}`);
            }
          }
        }
      }
    }
    expect(problems).toEqual([]);
  }, 60_000);

  it("writes follow-ups that fit the stage", () => {
    const profile = sampleProfile();
    const person = db.people.find((p) => p.name === "Karan Vaidya")!;
    const company = db.companies.find((c) => c.id === person.companyId)!;
    const nudge = composeFollowUp(profile, person, company, "Hello", "warm", "nudge");
    const reply = composeFollowUp(profile, person, company, "Hello", "warm", "reply");
    const thanks = composeFollowUp(profile, person, company, "Re: Hello", "formal", "thanks");
    expect(nudge.body).toMatch(/bumping/);
    expect(reply.body).not.toMatch(/bumping|buried/);
    expect(thanks.body).toMatch(/taking the time to talk/);
    expect(thanks.subject).toBe("Re: Hello");
    for (const f of [nudge, reply, thanks]) expect(truthCheck(`${f.subject}\n${f.body}`, profile, person, company)).toEqual([]);
  });

  it("reads a project subtitle starting with an -ed adjective as a noun phrase", () => {
    const base = sampleProfile();
    const profile = { ...base, projects: [{ name: "RateKeeper", description: "Distributed rate limiter in Go with Redis; 300+ GitHub stars.", tech: ["Go", "Redis"] }], achievements: [] };
    const person = db.people.find((p) => p.name === "Karan Vaidya")!;
    const company = db.companies.find((c) => c.id === person.companyId)!;
    const match = rankPeople(profile, db).find((m) => m.personId === person.id)!;
    const bodies = [0, 1, 2].map((variant) => composeEmail({ profile, person, company, match, tone: "warm", length: "standard", variant }, 2026.9).body);
    expect(bodies.join("\n")).not.toMatch(/I distributed/);
    expect(bodies.some((b) => b.includes("RateKeeper, a distributed rate limiter"))).toBe(true);
  });

  it("reads only listed skills, not the .js in framework names", () => {
    const cv = parseCv("Rohan Verma\nSKILLS\nFrameworks: React, Next.js, Node.js\nLanguages: Go, TypeScript\n", [], 2026);
    expect(cv.skills).not.toContain("JavaScript");
    expect(cv.skills).toEqual(expect.arrayContaining(["React", "Next.js", "Node.js", "Go", "TypeScript"]));
  });
});
