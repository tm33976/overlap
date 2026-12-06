import type { CandidateStatus, EmailCandidate, PatternId } from "./email/patterns";
import type { Sector } from "./normalize";

export type { CandidateStatus, EmailCandidate, PatternId, Sector };

export type Source = { url: string; title?: string; supports?: string };

export type Education = {
  school: string;
  schoolId: string | null;
  group: string | null;
  degree: string | null;
  field: string | null;
  endYear: number | null;
  source: string;
};

export type Experience = { company: string; companyKey: string; role: string | null; source: string };

export type Fact = { text: string; source: string };

export type Person = {
  id: string;
  name: string;
  firstName: string;
  role: string;
  companyId: string;
  technical: boolean;
  status: "current" | "former" | "unverified";
  current: boolean;
  location: string | null;
  education: Education[];
  experience: Experience[];
  hometown: { place: string; state: string | null; source: string } | null;
  facts: Fact[];
  links: { website?: string | null; x?: string | null; github?: string | null };
  email: { candidates: EmailCandidate[]; best: EmailCandidate | null };
};

export type GithubInfo = {
  org: string;
  url: string;
  verifiedBy: "website" | "manual";
  activeRepos: number;
  totalStars: number;
  languages: string[];
  topRepos: { name: string; url: string; stars: number; description: string | null; language: string | null }[];
  starterIssues?: StarterIssue[];
};

// An open, unclaimed issue in the company's public repos that a candidate
// could fix before writing.
export type StarterIssue = {
  repo: string;
  number: number;
  title: string;
  url: string;
  labels: string[];
  goodFirst: boolean;
  language: string | null;
  comments: number;
  updatedAt: string;
  score: number;
};

// A pull request the user opened on a company's repo. "author" means GitHub
// confirmed it was opened from the GitHub account on the user's profile.
export type Contribution = {
  companyId: string;
  url: string;
  repo: string;
  number: number;
  title: string;
  state: "open" | "merged" | "closed";
  verified: "author" | "exists";
  author: string;
  addedAt: number;
};

export type EmailIntel = {
  domain: string;
  provider: string;
  mx: string[];
  acceptsMail: boolean;
  spf: boolean;
  dmarc: string | null;
  pattern: PatternId | null;
  patternBasis: "published" | "named" | "shape" | null;
  patternSupport: number;
  evidence: { masked: string; patterns: PatternId[]; page: string }[];
  formatSources?: { label: string; url: string | null }[];
  altDomains?: { domains: string[]; why: string } | null;
  roleAddresses: { email: string; page: string }[];
  pagesChecked: number;
  robotsBlocked: number;
  obfuscatedPages: number;
  catchAll: boolean | null;
  smtpChecked: boolean;
  checkedAt: string | null;
};

export type Company = {
  id: string;
  name: string;
  website: string;
  domain: string;
  emailDomain: string;
  oneLiner: string;
  sector: Sector;
  sectors: Sector[];
  hq: string;
  city: string | null;
  globalHq: string | null;
  founded: number | null;
  status: string;
  stage: string | null;
  headcount: string | null;
  notes: string | null;
  techStack: string[];
  github: GithubInfo | null;
  emailIntel: EmailIntel;
  fit: { score: number; reasons: string[] };
  recommendable: boolean;
  excludedReason: string | null;
  sources: Source[];
};

export type EmailMethod = { id: string; label: string; detail: string; found: number; checked: number; unit: string };

export type EmailFunnel = {
  founders: number;
  candidates: number;
  best: Record<CandidateStatus, number>;
  methods: EmailMethod[];
  smtp: { ran: boolean; checked: number; accepted: number; rejected: number; catchAllDomains: number; note: string };
};

export type Database = {
  version: string;
  generatedAt: string;
  companies: Company[];
  people: Person[];
  stats: {
    companies: number;
    recommendable: number;
    people: number;
    currentFounders: number;
    facts: number;
    sources: number;
    withEducation: number;
    withExperience: number;
    domainsAcceptingMail: number;
    providers: Record<string, number>;
    patternsFound: number;
    githubOrgs: number;
    starterCompanies?: number;
    starterIssues?: number;
    email?: EmailFunnel;
  };
  emailStats: {
    priors: Record<PatternId, number>;
    observed: Partial<Record<PatternId, number>>;
    statusCounts: Record<CandidateStatus, number>;
  };
};

// ------------------------------------------------------------ user side

export type GoalRole = "engineering" | "product" | "design" | "data" | "growth" | "any";
export type GoalType = "internship" | "full-time" | "either";

export type ProfileEducation = {
  school: string;
  schoolId: string | null;
  group: string | null;
  degree: string | null;
  field: string | null;
  startYear: number | null;
  endYear: number | null;
};

export type ProfileExperience = { company: string; companyKey: string; role: string | null; period: string | null };

export type Project = { name: string; description: string; tech: string[] };

export type Profile = {
  name: string;
  email: string;
  phone: string;
  headline: string;
  education: ProfileEducation[];
  experience: ProfileExperience[];
  skills: string[];
  projects: Project[];
  achievements: string[];
  links: { linkedin?: string; github?: string; portfolio?: string };
  hometown: string;
  homeState: string | null;
  activities: string;
  interests: string[];
  sectors: Sector[];
  cities: string[];
  goal: { role: GoalRole; type: GoalType; start: string };
  pitch: string;
  cvText: string;
  cvFileName: string | null;
  contributions?: Contribution[];
};

export type ReasonKind =
  | "school"
  | "school-group"
  | "company"
  | "worked-there"
  | "stack"
  | "oss"
  | "sector"
  | "city"
  | "hometown"
  | "role"
  | "stage";

export type Reason = {
  kind: ReasonKind;
  label: string;
  detail: string;
  weight: number;
  userFact: string;
  theirFact: string;
  source?: string;
};

export type Match = { personId: string; score: number; reasons: Reason[]; connection: string };

export type Tone = "warm" | "direct" | "formal";
export type Length = "short" | "standard";

export type FactRef = { id: string; text: string; origin: "you" | "them" | "company"; source?: string };

export type DraftStatus = "draft" | "approved" | "sent";

export type Draft = {
  personId: string;
  subject: string;
  body: string;
  tone: Tone;
  length: Length;
  variant: number;
  engine: "rules" | "webllm" | "ollama";
  factsUsed: FactRef[];
  status: DraftStatus;
  edited: boolean;
  to?: string;
  createdAt: number;
  updatedAt: number;
};

export type Stage = "to-send" | "sent" | "replied" | "meeting" | "closed";
export type Outcome = "offer" | "referred" | "not-now" | "no-reply" | "bounced";

export type OutreachEvent = { at: number; kind: "drafted" | "approved" | "sent" | "stage" | "note" | "follow-up"; text: string; link?: string };

export type Outreach = {
  personId: string;
  stage: Stage;
  outcome: Outcome | null;
  sentAt: number | null;
  sentTo: string | null;
  sentVia: string | null;
  followUpAt: number | null;
  notes: string;
  events: OutreachEvent[];
};

export type AiEngine = "rules" | "webllm" | "ollama";

export type Settings = {
  testInbox: string;
  signature: string;
  engine: AiEngine;
  webllmModel: string;
  ollamaModel: string;
  followUpDays: number;
};
