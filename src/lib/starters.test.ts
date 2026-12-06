import { afterEach, describe, expect, it, vi } from "vitest";
import dbJson from "@/data/db.json";
import { composeEmail, truthCheck } from "./compose";
import { rankPeople } from "./match";
import { sampleProfile } from "./sample-profile";
import { parsePullUrl, rankStarters, verifyPull } from "./starters";
import type { Company, Contribution, Database } from "./types";

const db = dbJson as unknown as Database;
const signoz = db.companies.find((c) => c.name === "SigNoz")!;
const composio = db.companies.find((c) => c.name === "Composio")!;

const fakeCompany = (issues: Company["github"] extends infer G ? (G extends { starterIssues?: infer S } ? S : never) : never): Company => ({
  ...signoz,
  github: { ...signoz.github!, starterIssues: issues },
});

afterEach(() => vi.unstubAllGlobals());

describe("earn the intro", () => {
  it("ranks issues in the user's languages first", () => {
    const issue = (n: number, language: string, labels: string[], score: number) => ({ repo: "SigNoz/signoz", number: n, title: `Issue ${n}`, url: `https://github.com/SigNoz/signoz/issues/${n}`, labels, goodFirst: false, language, comments: 1, updatedAt: "2026-11-01T00:00:00Z", score });
    const company = fakeCompany([issue(1, "Rust", ["bug"], 5), issue(2, "Go", ["bug"], 4), issue(3, "HTML", ["documentation"], 4.5)]);
    const ranked = rankStarters({ ...sampleProfile(), skills: ["Go", "TypeScript"] }, company);
    expect(ranked.map((r) => r.issue.number)).toEqual([2, 3, 1]);
    expect(ranked[0]).toMatchObject({ fitsStack: true, skill: "Go" });
    expect(ranked[1]).toMatchObject({ docs: true, fitsStack: false });
  });

  it("parses pull request links and nothing else", () => {
    expect(parsePullUrl("https://github.com/SigNoz/signoz/pull/123")).toEqual({ owner: "SigNoz", repo: "signoz", number: 123 });
    expect(parsePullUrl("https://github.com/SigNoz/signoz/pull/123/files")).toMatchObject({ number: 123 });
    expect(parsePullUrl("https://github.com/SigNoz/signoz/issues/123")).toBeNull();
    expect(parsePullUrl("not a link")).toBeNull();
  });

  it("rejects pull requests outside the company's org or by someone else", async () => {
    const profile = { ...sampleProfile(), links: { github: "https://github.com/overlap-sample" } };
    expect((await verifyPull("https://github.com/someoneelse/repo/pull/1", profile, signoz, 0)).error).toMatch(/not in SigNoz's GitHub/);
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ title: "Fix", state: "open", merged_at: null, user: { login: "stranger" }, html_url: "https://github.com/SigNoz/signoz/pull/9" }), { status: 200 })));
    expect((await verifyPull("https://github.com/SigNoz/signoz/pull/9", profile, signoz, 0)).error).toMatch(/opened by @stranger/);
  });

  it("accepts the user's own merged pull request", async () => {
    const profile = { ...sampleProfile(), links: { github: "https://github.com/overlap-sample" } };
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ title: "Enable Prometheus target allocator", state: "closed", merged_at: "2026-12-01T00:00:00Z", user: { login: "Overlap-Sample" }, html_url: "https://github.com/SigNoz/charts/pull/600" }), { status: 200 })));
    const { contribution } = await verifyPull("https://github.com/SigNoz/charts/pull/600", profile, signoz, 42);
    expect(contribution).toMatchObject({ companyId: signoz.id, repo: "SigNoz/charts", number: 600, state: "merged", verified: "author", author: "Overlap-Sample", addedAt: 42 });
  });

  it("cites a verified contribution in emails to that company only, and it passes the truth check", () => {
    const contribution: Contribution = { companyId: signoz.id, url: "https://github.com/SigNoz/charts/pull/600", repo: "SigNoz/charts", number: 600, title: "Enable Prometheus target allocator", state: "merged", verified: "author", author: "overlap-sample", addedAt: 0 };
    const profile = { ...sampleProfile(), contributions: [contribution] };
    const matches = rankPeople(profile, db);
    const pranay = db.people.find((p) => p.name === "Pranay Prateek")!;
    const email = composeEmail({ profile, person: pranay, company: signoz, match: matches.find((m) => m.personId === pranay.id)!, tone: "warm", length: "short", variant: 0 }, 2026);
    expect(email.body).toContain('my pull request "Enable Prometheus target allocator" was merged into charts (https://github.com/SigNoz/charts/pull/600)');
    expect(email.factsUsed).toContainEqual(expect.objectContaining({ id: "you-contribution", source: contribution.url }));
    expect(truthCheck(`${email.subject}\n${email.body}`, profile, pranay, signoz)).toEqual([]);

    const karan = db.people.find((p) => p.name === "Karan Vaidya")!;
    const other = composeEmail({ profile, person: karan, company: composio, match: matches.find((m) => m.personId === karan.id)!, tone: "warm", length: "short", variant: 0 }, 2026);
    expect(other.body).not.toContain("pull request");
  });
});
