"use client";

import { ArrowLeft, ArrowRight, FileText, Lock, Plus, Sparkles, Trash2, Upload, Wand2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, type DragEvent, type ReactNode } from "react";
import { extractMessages, parseJsonLoose } from "@/lib/ai/prompts";
import { runAi } from "@/lib/ai/engine";
import { extractCvText } from "@/lib/cv/extract-text";
import { mergeExtracted, type Extracted } from "@/lib/cv/merge";
import { parseCv } from "@/lib/cv/parse";
import { emptyProfile } from "@/lib/match";
import { PREFERRED_CITIES, SECTORS, canonicalSkill, companyDisplay, companyKey, resolvePlace, resolveSchool, type Sector } from "@/lib/normalize";
import { SAMPLE_ANSWERS, SAMPLE_CV, SAMPLE_CV_NAME } from "@/lib/sample-cv";
import { useStore } from "@/lib/store";
import type { GoalRole, GoalType, Profile } from "@/lib/types";
import { toast } from "@/lib/use-data";
import { Badge, Button, Chip, Input, Segmented, Textarea, cn } from "./ui";

type Step = 1 | 2 | 3;

const ROLE_OPTIONS: { value: GoalRole; label: string }[] = [
  { value: "engineering", label: "Engineering" },
  { value: "product", label: "Product" },
  { value: "design", label: "Design" },
  { value: "data", label: "Data / ML" },
  { value: "growth", label: "Growth" },
  { value: "any", label: "Open" },
];
const TYPE_OPTIONS: { value: GoalType; label: string }[] = [
  { value: "internship", label: "Internship" },
  { value: "full-time", label: "Full-time" },
  { value: "either", label: "Either" },
];

function fromParsed(base: Profile, text: string, links: string[], fileName: string | null): { profile: Profile; warnings: string[] } {
  const now = new Date();
  const cv = parseCv(text, links, now.getFullYear() + now.getMonth() / 12);
  return {
    profile: {
      ...base,
      ...cv,
      sectors: base.sectors.length ? base.sectors : cv.sectors,
      cvText: text,
      cvFileName: fileName,
    },
    warnings: cv.warnings,
  };
}

export function Onboarding() {
  const router = useRouter();
  const saved = useStore((s) => s.profile);
  const settings = useStore((s) => s.settings);
  const setProfile = useStore((s) => s.setProfile);
  const setSettings = useStore((s) => s.setSettings);
  const [step, setStep] = useState<Step>(saved ? 3 : 1);
  const [draft, setDraft] = useState<Profile>(saved ?? emptyProfile());
  const [warnings, setWarnings] = useState<string[]>([]);

  const update = (patch: Partial<Profile>) => setDraft((d) => ({ ...d, ...patch }));

  const finish = () => {
    const homeState = resolvePlace(draft.hometown).state ?? draft.homeState;
    const profile = { ...draft, homeState };
    setProfile(profile);
    if (!settings.testInbox && profile.email && !/@example\.(com|org|net)$/i.test(profile.email)) setSettings({ testInbox: profile.email });
    toast("Profile saved. Ranking founders for you.", "success");
    router.push("/app/people");
  };

  return (
    <div className="min-h-full bg-white">
      <div className="mx-auto max-w-5xl px-5 pt-6 pb-16 md:px-8">
        <div className="mx-auto mb-10 h-1 max-w-xs overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuemin={1} aria-valuemax={3} aria-valuenow={step} aria-label="Onboarding progress">
          <div className="h-full rounded-full bg-brand-600 transition-all duration-500" style={{ width: `${(step / 3) * 100}%` }} />
        </div>
        {step === 1 && (
          <UploadStep
            onParsed={(text, links, fileName, answers) => {
              const { profile, warnings } = fromParsed(draft, text, links, fileName);
              setDraft(answers ? { ...profile, ...answers, sectors: profile.sectors } : profile);
              setWarnings(warnings);
              setStep(2);
            }}
          />
        )}
        {step === 2 && <QuestionsStep draft={draft} update={update} onBack={() => setStep(1)} onNext={() => setStep(3)} />}
        {step === 3 && <ReviewStep draft={draft} setDraft={setDraft} warnings={warnings} onBack={() => setStep(2)} onRestart={() => setStep(1)} onFinish={finish} />}
      </div>
    </div>
  );
}

// ------------------------------------------------------------ step 1

function UploadStep({ onParsed }: { onParsed: (text: string, links: string[], fileName: string | null, answers?: Partial<Profile>) => void }) {
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [paste, setPaste] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setBusy(true);
    try {
      const out = await extractCvText(file);
      onParsed(out.text, out.links, out.fileName);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not read that file.");
    } finally {
      setBusy(false);
    }
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    void handleFile(e.dataTransfer.files?.[0]);
  };

  return (
    <section
      className="mx-auto max-w-xl animate-rise text-center"
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
    >
      <h1 className="font-display text-4xl tracking-tight text-ink md:text-5xl">Hey, upload your CV.</h1>
      <p className="mx-auto mt-3 max-w-md text-[15px] text-muted">We read your education, past companies, skills and projects, then rank Indian startup founders by what you genuinely share with them.</p>

      {!paste ? (
        <div
          className={cn(
            "mt-8 flex flex-col items-center rounded-2xl border-2 border-dashed px-6 py-10 transition-colors",
            dragging ? "border-brand-400 bg-brand-50" : "border-line bg-canvas/60",
          )}
        >
          <div className="rounded-xl bg-white p-3 shadow-sm ring-1 ring-line">
            <Upload className="size-5 text-brand-600" aria-hidden />
          </div>
          <p className="mt-4 text-sm font-medium text-ink">Drag and drop your CV anywhere here</p>
          <p className="mt-1 text-[13px] text-muted">PDF, DOCX or TXT</p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Button variant="primary" loading={busy} onClick={() => input.current?.click()} icon={<FileText className="size-4" />}>
              Choose a file
            </Button>
            <Button variant="secondary" onClick={() => onParsed(SAMPLE_CV, [], SAMPLE_CV_NAME, { hometown: SAMPLE_ANSWERS.hometown, activities: SAMPLE_ANSWERS.activities, cities: ["Bengaluru", "Remote"] })} icon={<Sparkles className="size-4" />}>
              Try a sample CV
            </Button>
          </div>
          <button type="button" onClick={() => setPaste(true)} className="mt-4 text-[13px] text-brand-700 hover:underline">
            or paste the text instead
          </button>
          <input ref={input} type="file" accept=".pdf,.docx,.txt,.md,application/pdf" className="sr-only" onChange={(e) => void handleFile(e.target.files?.[0])} aria-label="Upload CV" />
        </div>
      ) : (
        <div className="mt-8 text-left">
          <Textarea rows={12} value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste your CV text here…" aria-label="CV text" />
          <div className="mt-3 flex justify-between">
            <Button variant="ghost" onClick={() => setPaste(false)}>
              Back to upload
            </Button>
            <Button variant="primary" disabled={text.trim().length < 80} onClick={() => onParsed(text, [], null)}>
              Read this text
            </Button>
          </div>
        </div>
      )}
      {error && <p className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
      <p className="mt-6 inline-flex items-center gap-1.5 text-xs text-muted">
        <Lock className="size-3.5" aria-hidden /> Your CV is read in this browser and never uploaded.
      </p>
    </section>
  );
}

// ------------------------------------------------------------ step 2

function Question({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-line bg-white p-5 shadow-[0_1px_2px_rgb(15_23_42_/_0.04)]">
      <h2 className="mb-3 text-[15px] font-medium text-ink">{title}</h2>
      {children}
    </div>
  );
}

function QuestionsStep({ draft, update, onBack, onNext }: { draft: Profile; update: (p: Partial<Profile>) => void; onBack: () => void; onNext: () => void }) {
  const toggleSector = (s: Sector) => update({ sectors: draft.sectors.includes(s) ? draft.sectors.filter((x) => x !== s) : [...draft.sectors, s] });
  const toggleCity = (c: string) => update({ cities: draft.cities.includes(c) ? draft.cities.filter((x) => x !== c) : [...draft.cities, c] });
  return (
    <section className="mx-auto max-w-2xl animate-rise">
      <h1 className="text-center font-display text-4xl tracking-tight text-ink">A few quick questions.</h1>
      <p className="mt-2 text-center text-[15px] text-muted">These are the things a CV leaves out, and often the best way in.</p>
      <div className="mt-8 space-y-4">
        <Question title="Where did you grow up?">
          <Input value={draft.hometown} onChange={(e) => update({ hometown: e.target.value })} placeholder="e.g. Jaipur, Rajasthan" aria-label="Hometown" />
        </Question>
        <Question title="What do you spend real time on outside school or work?">
          <Textarea rows={3} value={draft.activities} onChange={(e) => update({ activities: e.target.value })} placeholder="Sports, clubs, open source, music, volunteering…" aria-label="Activities" />
        </Question>
        <Question title="What are you looking for?">
          <div className="space-y-3">
            <Segmented label="Role" value={draft.goal.role} onChange={(role) => update({ goal: { ...draft.goal, role } })} options={ROLE_OPTIONS} />
            <div className="flex flex-wrap items-center gap-3">
              <Segmented label="Type" value={draft.goal.type} onChange={(type) => update({ goal: { ...draft.goal, type } })} options={TYPE_OPTIONS} />
              <Input className="w-48" value={draft.goal.start} onChange={(e) => update({ goal: { ...draft.goal, start: e.target.value } })} placeholder="Start, e.g. January 2027" aria-label="Start date" />
            </div>
          </div>
        </Question>
        <Question title="Which areas excite you?">
          <div className="flex flex-wrap gap-2">
            {(Object.keys(SECTORS) as Sector[]).map((s) => (
              <Chip key={s} active={draft.sectors.includes(s)} onClick={() => toggleSector(s)}>
                {SECTORS[s]}
              </Chip>
            ))}
          </div>
        </Question>
        <Question title="Where would you like to work?">
          <div className="flex flex-wrap gap-2">
            {PREFERRED_CITIES.map((c) => (
              <Chip key={c} active={draft.cities.includes(c)} onClick={() => toggleCity(c)}>
                {c}
              </Chip>
            ))}
          </div>
        </Question>
        <Question title="Anything every email should say? (optional)">
          <Input value={draft.pitch} onChange={(e) => update({ pitch: e.target.value })} placeholder="e.g. I'm happy to start with a short paid trial project" aria-label="Pitch" />
        </Question>
      </div>
      <div className="mt-8 flex justify-between">
        <Button variant="ghost" onClick={onBack} icon={<ArrowLeft className="size-4" />}>
          Back
        </Button>
        <Button variant="primary" size="lg" onClick={onNext}>
          See what we read <ArrowRight className="size-4" />
        </Button>
      </div>
    </section>
  );
}

// ------------------------------------------------------------ step 3

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[110px_1fr] items-start gap-3 border-b border-line py-3 last:border-0">
      <span className="pt-2 text-[13px] text-muted">{label}</span>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

function ChipEditor({ items, onChange, placeholder, normalise }: { items: string[]; onChange: (v: string[]) => void; placeholder: string; normalise?: (s: string) => string }) {
  const [value, setValue] = useState("");
  const add = () => {
    const v = (normalise ? normalise(value) : value).trim();
    if (v && !items.includes(v)) onChange([...items, v]);
    setValue("");
  };
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {items.map((s) => (
        <Chip key={s} onRemove={() => onChange(items.filter((x) => x !== s))}>
          {s}
        </Chip>
      ))}
      <input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === ",") {
            e.preventDefault();
            add();
          }
        }}
        onBlur={add}
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-7 min-w-28 flex-1 bg-transparent px-1 text-[13px] outline-none placeholder:text-slate-400"
      />
    </div>
  );
}

function ReviewStep({ draft, setDraft, warnings, onBack, onRestart, onFinish }: { draft: Profile; setDraft: (fn: (p: Profile) => Profile) => void; warnings: string[]; onBack: () => void; onRestart: () => void; onFinish: () => void }) {
  const settings = useStore((s) => s.settings);
  const [aiBusy, setAiBusy] = useState(false);
  const update = (patch: Partial<Profile>) => setDraft((d) => ({ ...d, ...patch }));

  const improveWithAi = async () => {
    setAiBusy(true);
    try {
      const raw = await runAi(settings.engine, extractMessages(draft.cvText), { webllmModel: settings.webllmModel, ollamaModel: settings.ollamaModel, json: true });
      const parsed = parseJsonLoose<Extracted>(raw);
      if (!parsed) throw new Error("The model did not return usable JSON. Your rule-based results are unchanged.");
      setDraft((d) => mergeExtracted(d, parsed, d.cvText));
      toast("Filled gaps from the model. Only facts found in your CV text were kept.", "success");
    } catch (e) {
      toast(e instanceof Error ? e.message : "AI extraction failed.", "error");
    } finally {
      setAiBusy(false);
    }
  };

  const canFinish = draft.name.trim() && (draft.education.length || draft.experience.length);

  return (
    <section className="animate-rise">
      <div className="text-center">
        <h1 className="font-display text-4xl tracking-tight text-ink">Here&apos;s what we read.</h1>
        <p className="mt-2 text-[15px] text-muted">Fix anything that&apos;s off. Emails only ever use these facts.</p>
      </div>
      {warnings.length > 0 && (
        <ul className="mx-auto mt-5 max-w-2xl space-y-1 rounded-xl bg-amber-50 px-4 py-3 text-[13px] text-amber-900">
          {warnings.map((w) => (
            <li key={w}>• {w}</li>
          ))}
        </ul>
      )}
      <div className="mt-8 grid gap-5 lg:grid-cols-[1.35fr_1fr]">
        <div className="card p-5">
          <div className="mb-1 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink">From your CV</h2>
            {draft.cvFileName && <span className="truncate text-xs text-muted">{draft.cvFileName}</span>}
          </div>
          <Fact label="Name">
            <Input value={draft.name} onChange={(e) => update({ name: e.target.value })} aria-label="Name" />
          </Fact>
          <Fact label="Email">
            <Input type="email" value={draft.email} onChange={(e) => update({ email: e.target.value })} aria-label="Email" />
          </Fact>
          <Fact label="Headline">
            <Input value={draft.headline} onChange={(e) => update({ headline: e.target.value })} aria-label="Headline" />
          </Fact>
          <Fact label="Education">
            <div className="space-y-2">
              {draft.education.map((e, i) => {
                const known = resolveSchool(e.school);
                return (
                  <div key={i} className="rounded-lg border border-line p-2.5">
                    <div className="flex items-center gap-2">
                      <Input
                        value={e.school}
                        onChange={(ev) => {
                          const s = resolveSchool(ev.target.value);
                          const next = [...draft.education];
                          next[i] = { ...e, school: ev.target.value, schoolId: s?.id ?? null, group: s?.group ?? null };
                          update({ education: next });
                        }}
                        aria-label="School"
                      />
                      <button type="button" onClick={() => update({ education: draft.education.filter((_, j) => j !== i) })} className="text-slate-400 hover:text-rose-600" aria-label="Remove school">
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                    <div className="mt-2 grid grid-cols-[1fr_1.4fr_80px] gap-2">
                      <Input value={e.degree ?? ""} onChange={(ev) => { const next = [...draft.education]; next[i] = { ...e, degree: ev.target.value || null }; update({ education: next }); }} placeholder="Degree" aria-label="Degree" />
                      <Input value={e.field ?? ""} onChange={(ev) => { const next = [...draft.education]; next[i] = { ...e, field: ev.target.value || null }; update({ education: next }); }} placeholder="Field" aria-label="Field" />
                      <Input value={e.endYear ?? ""} inputMode="numeric" onChange={(ev) => { const next = [...draft.education]; next[i] = { ...e, endYear: Number(ev.target.value) || null }; update({ education: next }); }} placeholder="Year" aria-label="Graduation year" />
                    </div>
                    {known ? <Badge tone="green" className="mt-2">Matched: {known.name}</Badge> : <Badge className="mt-2">Not in our school list; still used as written</Badge>}
                  </div>
                );
              })}
              <Button size="sm" variant="ghost" icon={<Plus className="size-3.5" />} onClick={() => update({ education: [...draft.education, { school: "", schoolId: null, group: null, degree: null, field: null, startYear: null, endYear: null }] })}>
                Add school
              </Button>
            </div>
          </Fact>
          <Fact label="Experience">
            <div className="space-y-2">
              {draft.experience.map((x, i) => (
                <div key={i} className="grid grid-cols-[1fr_1fr_auto] items-center gap-2">
                  <Input value={x.role ?? ""} onChange={(ev) => { const next = [...draft.experience]; next[i] = { ...x, role: ev.target.value || null }; update({ experience: next }); }} placeholder="Role" aria-label="Role" />
                  <Input value={x.company} onChange={(ev) => { const next = [...draft.experience]; next[i] = { ...x, company: ev.target.value, companyKey: companyKey(ev.target.value) }; update({ experience: next }); }} onBlur={() => { const next = [...draft.experience]; next[i] = { ...x, company: companyDisplay(x.company) }; update({ experience: next }); }} placeholder="Company" aria-label="Company" />
                  <button type="button" onClick={() => update({ experience: draft.experience.filter((_, j) => j !== i) })} className="text-slate-400 hover:text-rose-600" aria-label="Remove role">
                    <Trash2 className="size-4" />
                  </button>
                </div>
              ))}
              <Button size="sm" variant="ghost" icon={<Plus className="size-3.5" />} onClick={() => update({ experience: [...draft.experience, { company: "", companyKey: "", role: null, period: null }] })}>
                Add role
              </Button>
            </div>
          </Fact>
          <Fact label="Skills">
            <ChipEditor items={draft.skills} onChange={(skills) => update({ skills })} placeholder="Add a skill" normalise={canonicalSkill} />
          </Fact>
          <Fact label="Projects">
            <div className="space-y-2">
              {draft.projects.map((p, i) => (
                <div key={i} className="rounded-lg border border-line p-2.5">
                  <div className="flex items-center gap-2">
                    <Input value={p.name} onChange={(ev) => { const next = [...draft.projects]; next[i] = { ...p, name: ev.target.value }; update({ projects: next }); }} aria-label="Project name" />
                    <button type="button" onClick={() => update({ projects: draft.projects.filter((_, j) => j !== i) })} className="text-slate-400 hover:text-rose-600" aria-label="Remove project">
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                  <Textarea rows={2} className="mt-2" value={p.description} onChange={(ev) => { const next = [...draft.projects]; next[i] = { ...p, description: ev.target.value }; update({ projects: next }); }} aria-label="Project description" />
                  {p.tech.length > 0 && <p className="mt-1.5 text-xs text-muted">{p.tech.join(" · ")}</p>}
                </div>
              ))}
            </div>
          </Fact>
          <Fact label="Links">
            <div className="grid gap-2">
              {(["portfolio", "github", "linkedin"] as const).map((k) => (
                <Input key={k} value={draft.links[k] ?? ""} onChange={(e) => update({ links: { ...draft.links, [k]: e.target.value || undefined } })} placeholder={k === "portfolio" ? "Portfolio URL" : k === "github" ? "GitHub URL" : "LinkedIn URL"} aria-label={k} />
              ))}
            </div>
          </Fact>
        </div>

        <div className="space-y-5">
          <div className="card p-5">
            <h2 className="mb-1 text-sm font-semibold text-ink">From your answers</h2>
            <Fact label="Hometown">
              <Input value={draft.hometown} onChange={(e) => update({ hometown: e.target.value })} placeholder="City, State" aria-label="Hometown" />
            </Fact>
            <Fact label="Goal">
              <p className="pt-2 text-sm text-ink">
                {ROLE_OPTIONS.find((r) => r.value === draft.goal.role)?.label} · {TYPE_OPTIONS.find((t) => t.value === draft.goal.type)?.label}
                {draft.goal.start ? ` · from ${draft.goal.start}` : ""}
              </p>
            </Fact>
            <Fact label="Sectors">
              <p className="pt-2 text-sm text-ink">{draft.sectors.map((s) => SECTORS[s]).join(", ") || "Any"}</p>
            </Fact>
            <Fact label="Cities">
              <p className="pt-2 text-sm text-ink">{draft.cities.join(", ") || "Anywhere"}</p>
            </Fact>
            <Fact label="Interests">
              <ChipEditor items={draft.interests} onChange={(interests) => update({ interests })} placeholder="Add an interest" />
            </Fact>
            <Fact label="Outside work">
              <Textarea rows={2} value={draft.activities} onChange={(e) => update({ activities: e.target.value })} aria-label="Outside work" />
            </Fact>
          </div>
          <div className="card p-5 text-[13px] text-muted">
            <p className="flex items-center gap-1.5 font-medium text-ink">
              <Wand2 className="size-4 text-brand-600" /> Missed something?
            </p>
            <p className="mt-1">Rules read most CVs well. An open-source model can fill gaps; it only keeps facts that appear in your CV text.</p>
            <Button size="sm" className="mt-3" variant="subtle" loading={aiBusy} disabled={settings.engine === "rules" || !draft.cvText} onClick={improveWithAi}>
              Fill gaps with AI
            </Button>
            {settings.engine === "rules" && <p className="mt-2 text-xs">Turn on an AI engine in Settings to use this.</p>}
          </div>
        </div>
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <Button variant="ghost" onClick={onBack} icon={<ArrowLeft className="size-4" />}>
            Back
          </Button>
          <Button variant="ghost" onClick={onRestart} icon={<Upload className="size-4" />}>
            Upload a different CV
          </Button>
        </div>
        <Button variant="primary" size="lg" disabled={!canFinish} onClick={onFinish}>
          Looks right, find my people <ArrowRight className="size-4" />
        </Button>
      </div>
    </section>
  );
}
