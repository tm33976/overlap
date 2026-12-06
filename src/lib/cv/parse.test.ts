import { describe, expect, it } from "vitest";
import { SAMPLE_CV } from "../sample-cv";
import { parseCv, splitSections } from "./parse";
import { docxXmlToText, itemsToLines } from "./extract-text";

describe("parseCv on the sample CV", () => {
  const cv = parseCv(SAMPLE_CV, [], 2026);

  it("finds identity and links", () => {
    expect(cv.name).toBe("Aarav Mehta");
    expect(cv.email).toBe("aarav.sample@example.com");
    expect(cv.links.github).toBe("https://github.com/overlap-sample");
    expect(cv.links.linkedin).toBe("https://linkedin.com/in/overlap-sample");
    expect(cv.links.portfolio).toBe("https://aarav-sample.vercel.app");
  });

  it("normalises education", () => {
    const iitb = cv.education.find((e) => e.schoolId === "iit-bombay");
    expect(iitb).toMatchObject({ school: "IIT Bombay", group: "IIT", degree: "B.Tech", field: "Computer Science", startYear: 2023, endYear: 2027 });
    expect(cv.headline).toBe("B.Tech Computer Science student at IIT Bombay (class of 2027)");
  });

  it("splits roles from companies", () => {
    expect(cv.experience.map((e) => [e.company, e.role])).toEqual([
      ["Microsoft", "Software Engineering Intern"],
      ["Fyle (seed-stage fintech)", "Backend Intern"],
    ]);
    expect(cv.experience[0].companyKey).toBe("microsoft");
  });

  it("extracts projects, skills, achievements and sectors", () => {
    expect(cv.projects.map((p) => p.name)).toEqual(["Toolbelt", "SplitUPI", "Pulse"]);
    expect(cv.projects[0].tech).toEqual(expect.arrayContaining(["TypeScript", "Node.js", "PostgreSQL"]));
    expect(cv.skills).toEqual(expect.arrayContaining(["TypeScript", "Go", "Python", "React", "Next.js", "Node.js", "PostgreSQL", "Docker", "LLMs"]));
    expect(cv.achievements).toHaveLength(3);
    expect(cv.sectors).toEqual(expect.arrayContaining(["ai", "fintech", "devtools"]));
    expect(cv.warnings).toEqual([]);
  });

  it("does not read ambiguous words as skills outside the skills section", () => {
    const prose = parseCv("Jane Doe\nSUMMARY\nI go to great lengths to rest and excel at C programs\n", [], 2026);
    expect(prose.skills).not.toContain("Go");
    expect(prose.skills).not.toContain("Excel");
    expect(prose.skills).not.toContain("REST APIs");
  });

  it("does not read degrees as websites", () => {
    const degreesOnly = parseCv("Rohan Verma\nrohan@example.com | github.com/rohan-v\nEDUCATION\nIIT Roorkee\nB.Tech, Computer Science | 2022 - 2026\nM.Sc. exchange term\n", [], 2026);
    expect(degreesOnly.links.portfolio).toBeUndefined();
    const withSite = parseCv("Rohan Verma\nrohan.dev | B.Tech, IIT Roorkee\n", [], 2026);
    expect(withSite.links.portfolio).toBe("https://rohan.dev");
  });
});

describe("text helpers", () => {
  it("recognises section headers", () => {
    const s = splitSections("Name\nWORK EXPERIENCE\nA\nTechnical Skills:\nB\n");
    expect([...s.keys()]).toEqual(["header", "experience", "skills"]);
  });

  it("rebuilds PDF lines from positioned items", () => {
    const lines = itemsToLines([
      { str: "Intern", x: 120, y: 700, fontSize: 10, hasEOL: false, width: 30 },
      { str: "Microsoft", x: 10, y: 700.5, fontSize: 10, hasEOL: false, width: 48 },
      { str: "E", x: 10, y: 680, fontSize: 12, hasEOL: false, width: 8 },
      { str: "XPERIENCE", x: 18.4, y: 680, fontSize: 9.6, hasEOL: true, width: 60 },
    ]);
    expect(lines).toEqual(["Microsoft Intern", "EXPERIENCE"]);
  });

  it("repairs small-caps headings and symbol-font bullets", () => {
    const cv = parseCv("T USHAR M ISHRA\nE XPERIENCE\nSoftware Intern – Acme Labs Sep 2026 – Present\n\uf0b7 Built things for Acme\nE DUCATION\nJaypee University of Engineering and Technology July 2022 – June 2026\nB.Tech in Computer Science", [], 2026);
    expect(cv.name).toBe("Tushar Mishra");
    expect(cv.experience[0]).toMatchObject({ company: "Acme Labs", role: "Software Intern" });
    expect(cv.education[0]).toMatchObject({ school: "Jaypee University of Engineering and Technology", schoolId: "juet", degree: "B.Tech" });
  });

  it("reads DOCX paragraphs", () => {
    expect(docxXmlToText("<w:p><w:r><w:t>Hello</w:t></w:r></w:p><w:p><w:r><w:t>World &amp; co</w:t></w:r></w:p>")).toBe("Hello\nWorld & co\n");
  });
});
