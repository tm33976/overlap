import { describe, expect, it } from "vitest";
import { bestCandidate, rankCandidates } from "./patterns";

const live = { acceptsMail: true, pattern: null, patternSupport: 0, catchAll: null };

describe("rankCandidates evidence", () => {
  it("ranks pattern guesses by prior when there is no evidence", () => {
    const list = rankCandidates("Pranay Prateek", "signoz.io", live);
    expect(list[0]).toMatchObject({ address: "pranay@signoz.io", status: "guess" });
    expect(list.every((c) => c.status === "guess")).toBe(true);
  });

  it("marks the domain's known format as likely", () => {
    const list = rankCandidates("Abhinav Asthana", "postman.com", { ...live, pattern: "first", patternSupport: 2 });
    expect(bestCandidate(list)).toMatchObject({ address: "abhinav@postman.com", status: "likely" });
  });

  it("promotes a published address and keeps its source", () => {
    const list = rankCandidates("Pranay Prateek", "signoz.io", live, undefined, {}, { "pranay@signoz.io": { label: "SigNoz's own site", url: "https://signoz.io/blog/x" } });
    expect(list[0]).toMatchObject({ status: "published", source: "https://signoz.io/blog/x" });
  });

  it("adds published addresses that follow no common format", () => {
    const list = rankCandidates("Soham Ganatra", "composio.dev", live, undefined, {}, { "soham.g@composio.dev": { label: "dev.to" } });
    const custom = list.find((c) => c.address === "soham.g@composio.dev");
    expect(custom).toMatchObject({ pattern: "other", status: "published" });
  });

  it("accepts evidenced addresses on the company's other mail domains, but never guesses there", () => {
    const evidence = { ...live, altDomains: ["interviewbit.com"] };
    const list = rankCandidates("Abhimanyu Saxena", "scaler.com", evidence, undefined, {}, { "abhimanyu@interviewbit.com": { label: "MCA company filing" } });
    expect(list[0]).toMatchObject({ address: "abhimanyu@interviewbit.com", status: "published" });
    expect(list.filter((c) => c.address.endsWith("@interviewbit.com"))).toHaveLength(1);
    const elsewhere = rankCandidates("Abhimanyu Saxena", "scaler.com", live, undefined, {}, { "abhimanyu@interviewbit.com": { label: "MCA company filing" } });
    expect(elsewhere.some((c) => c.address.endsWith("@interviewbit.com"))).toBe(false);
  });

  it("treats an independent confirmation as verified, above published", () => {
    const list = rankCandidates(
      "Sudarshan Kamath",
      "smallest.ai",
      live,
      undefined,
      {},
      { "sudarshan@smallest.ai": { label: "arXiv paper (author block)" } },
      { "sudarshan@smallest.ai": { label: "Gravatar account", url: "https://gravatar.com/x" } },
    );
    expect(list[0]).toMatchObject({ address: "sudarshan@smallest.ai", status: "verified", source: "https://gravatar.com/x" });
    expect(list[0].why).toContain("also published");
  });

  it("lets an SMTP rejection override any other evidence", () => {
    const list = rankCandidates("Pranay Prateek", "signoz.io", live, undefined, { "pranay@signoz.io": "rejected" }, { "pranay@signoz.io": { label: "old page" } });
    expect(list.find((c) => c.address === "pranay@signoz.io")?.status).toBe("invalid");
    expect(bestCandidate(list)?.address).not.toBe("pranay@signoz.io");
  });

  it("does not verify on a catch-all domain", () => {
    const list = rankCandidates("Pranay Prateek", "signoz.io", { ...live, catchAll: true }, undefined, { "pranay@signoz.io": "accepted" });
    expect(list.find((c) => c.address === "pranay@signoz.io")?.status).toBe("risky");
  });
});
