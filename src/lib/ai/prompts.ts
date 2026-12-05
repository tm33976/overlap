import type { FactRef, Tone } from "../types";

export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

export function polishMessages(draft: { subject: string; body: string }, facts: FactRef[], tone: Tone): ChatMessage[] {
  const factLines = facts.map((f) => `- (${f.origin === "you" ? "about me" : f.origin === "them" ? "about them" : "about their company"}) ${f.text}`).join("\n");
  return [
    {
      role: "system",
      content: [
        "You edit short cold emails from a student or early-career engineer to a startup founder in India.",
        "Rewrite the draft so it reads naturally and personally, in at most 140 words.",
        "Hard rules:",
        "1. Use ONLY facts that appear in the draft or the FACTS list. Never add schools, companies, numbers, dates, names, achievements or opinions about the founder that are not given.",
        "2. Keep the greeting line and the sign-off block exactly as they are.",
        "3. Keep exactly one clear ask.",
        `4. Tone: ${tone === "warm" ? "warm and friendly" : tone === "direct" ? "direct and brief" : "polite and formal"}. No flattery, no buzzwords, no exclamation marks.`,
        'Reply with JSON only: {"subject": "...", "body": "..."}',
      ].join("\n"),
    },
    { role: "user", content: `FACTS (all verified):\n${factLines}\n\nDRAFT SUBJECT: ${draft.subject}\n\nDRAFT BODY:\n${draft.body}` },
  ];
}

export function extractMessages(cvText: string): ChatMessage[] {
  return [
    {
      role: "system",
      content: [
        "Extract facts from the CV text. Only include facts that are written in the text; never guess.",
        'Reply with JSON only, using this shape: {"name": "", "education": [{"school": "", "degree": "", "field": "", "startYear": 0, "endYear": 0}], "experience": [{"company": "", "role": "", "period": ""}], "skills": [""], "projects": [{"name": "", "description": "", "tech": [""]}], "achievements": [""], "interests": [""]}',
      ].join("\n"),
    },
    { role: "user", content: cvText.slice(0, 7000) },
  ];
}

export function parseJsonLoose<T>(text: string): T | null {
  const cleaned = text.replace(/<think>[\s\S]*?<\/think>/g, "").replace(/```(json)?/g, "");
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(cleaned.slice(start, end + 1)) as T;
  } catch {
    return null;
  }
}
