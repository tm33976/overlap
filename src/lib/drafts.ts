import { composeEmail } from "./compose";
import type { Company, Draft, Length, Match, Person, Profile, Tone } from "./types";

export function makeDraft(args: {
  profile: Profile;
  person: Person;
  company: Company;
  match: Match;
  tone?: Tone;
  length?: Length;
  variant?: number;
  signature?: string;
  now: number;
}): Draft {
  const { profile, person, company, match, tone = "warm", length = "standard", variant = 0, signature, now } = args;
  const date = new Date(now);
  const year = date.getFullYear() + date.getMonth() / 12;
  const email = composeEmail({ profile, person, company, match, tone, length, variant, signature }, year);
  return {
    personId: person.id,
    subject: email.subject,
    body: email.body,
    tone,
    length,
    variant,
    engine: "rules",
    factsUsed: email.factsUsed,
    status: "draft",
    edited: false,
    createdAt: now,
    updatedAt: now,
  };
}

export function gmailComposeUrl(to: string, subject: string, body: string): string {
  const q = new URLSearchParams({ view: "cm", fs: "1", to, su: subject, body });
  return `https://mail.google.com/mail/?${q.toString()}`;
}

export function mailtoUrl(to: string, subject: string, body: string): string {
  return `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
