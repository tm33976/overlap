import { describe, expect, it } from "vitest";
import dbJson from "../data/db.json";
import { composeEmail, composeFollowUp, truthCheck } from "./compose";
import { rankPeople } from "./match";
import { sampleProfile } from "./sample-profile";
import type { Database } from "./types";

const db = dbJson as unknown as Database;

describe("ranking", () => {
  const profile = sampleProfile();
  const matches = rankPeople(profile, db);
  const byId = new Map(db.people.map((p) => [p.id, p]));

  it("prints the top of the list for eyeballing", () => {
    const top = matches.slice(0, 10).map((m) => {
      const p = byId.get(m.personId)!;
      return `${String(m.score).padStart(3)} ${p.name} (${p.companyId}) :: ${m.reasons.map((r) => `${r.label}[${r.weight}]`).join(", ")}`;
    });
    console.log(top.join("\n"));
    expect(top.length).toBe(10);
  });

  it("puts the IIT Bombay + Jaipur technical founder near the top", () => {
    const idx = matches.findIndex((m) => byId.get(m.personId)?.name === "Karan Vaidya");
    expect(idx).toBeGreaterThanOrEqual(0);
    expect(idx).toBeLessThan(3);
    const kinds = matches[idx].reasons.map((r) => r.kind);
    expect(kinds).toEqual(expect.arrayContaining(["school", "hometown", "role"]));
  });

  it("finds the shared-employer connection", () => {
    const m = matches.find((x) => byId.get(x.personId)?.name === "Shashank Kumar");
    expect(m?.reasons.some((r) => r.kind === "company" && r.label === "Both ex-Microsoft")).toBe(true);
  });

  it("only recommends current founders at recommendable companies", () => {
    const companies = new Map(db.companies.map((c) => [c.id, c]));
    for (const m of matches) {
      const p = byId.get(m.personId)!;
      expect(p.current).toBe(true);
      expect(companies.get(p.companyId)!.recommendable).toBe(true);
      expect(m.score).toBeGreaterThanOrEqual(0);
      expect(m.score).toBeLessThanOrEqual(100);
    }
  });
});

describe("composing", () => {
  const profile = sampleProfile();
  const matches = rankPeople(profile, db);
  const karan = db.people.find((p) => p.name === "Karan Vaidya")!;
  const company = db.companies.find((c) => c.id === karan.companyId)!;
  const match = matches.find((m) => m.personId === karan.id)!;

  it("writes a short, specific, true email", () => {
    const email = composeEmail({ profile, person: karan, company, match, tone: "warm", length: "standard", variant: 0 }, 2026);
    console.log(`SUBJECT: ${email.subject}\n\n${email.body}`);
    expect(email.subject).toContain("Composio");
    expect(email.body).toMatch(/^Hi Karan,/);
    expect(email.body).toContain("IIT Bombay");
    expect(email.body).toContain("Jaipur");
    expect(email.body.split(/\s+/).length).toBeLessThan(170);
    expect(email.factsUsed.some((f) => f.origin === "them" && f.source)).toBe(true);
    expect(truthCheck(email.body, profile, karan, company)).toEqual([]);
  });

  it("every variant, tone and length passes the truth check for the top 15", () => {
    for (const m of matches.slice(0, 15)) {
      const person = db.people.find((p) => p.id === m.personId)!;
      const co = db.companies.find((c) => c.id === person.companyId)!;
      for (const tone of ["warm", "direct", "formal"] as const) {
        for (const length of ["short", "standard"] as const) {
          for (const variant of [0, 1, 2]) {
            const e = composeEmail({ profile, person, company: co, match: m, tone, length, variant }, 2026);
            const issues = truthCheck(`${e.subject}\n${e.body}`, profile, person, co);
            expect(issues, `${person.name} ${tone} ${length} ${variant}: ${JSON.stringify(issues)}\n${e.body}`).toEqual([]);
          }
        }
      }
    }
  });

  it("flags invented schools, companies and numbers", () => {
    const issues = truthCheck("Hi Karan, I loved your time at Stanford and Flipkart, where you grew revenue 300%.", profile, karan, company);
    expect(issues.map((i) => i.kind)).toEqual(expect.arrayContaining(["school", "company", "number"]));
  });

  it("writes a follow-up", () => {
    const f = composeFollowUp(profile, karan, company, "Hello", "warm");
    expect(f.subject).toBe("Re: Hello");
    expect(f.body).toContain("Composio");
  });
});
