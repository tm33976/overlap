"use client";

import { AlertTriangle, CheckCircle2, Copy, ExternalLink, Inbox, Mail, RefreshCw, Send, ShieldCheck, Sparkles, Trash2, Wand2 } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { runAi } from "@/lib/ai/engine";
import { parseJsonLoose, polishMessages } from "@/lib/ai/prompts";
import { truthCheck, type TruthIssue } from "@/lib/compose";
import { gmailComposeUrl, makeDraft } from "@/lib/drafts";
import { useStore } from "@/lib/store";
import type { Company, Draft, Length, Person, Tone } from "@/lib/types";
import { toast, useLookup, useMatches } from "@/lib/use-data";
import { PageHeader } from "./app-shell";
import { ConfirmDialog } from "./confirm-dialog";
import { Avatar, Badge, Button, EmailStatus, EmptyState, Input, Segmented, SourceLink, Textarea, cn } from "./ui";

const STATUS_TONE = { draft: "neutral", approved: "brand", sent: "green" } as const;

type RegenPatch = { tone?: Tone; length?: Length; variant?: number };

export function DraftsView() {
  const { people, companies } = useLookup();
  const { byPerson } = useMatches();
  const drafts = useStore((s) => s.drafts);
  const params = useSearchParams();
  const router = useRouter();

  const list = useMemo(
    () =>
      Object.values(drafts)
        .filter((d) => people.has(d.personId))
        .sort((a, b) => (byPerson.get(b.personId)?.score ?? 0) - (byPerson.get(a.personId)?.score ?? 0)),
    [drafts, people, byPerson],
  );
  const activeId = params.get("person") && drafts[params.get("person")!] ? params.get("person")! : list[0]?.personId;
  const active = activeId ? drafts[activeId] : undefined;

  if (!list.length) {
    return (
      <div className="min-h-full">
        <PageHeader title="Drafts" subtitle="Review, edit and test-send your emails" />
        <EmptyState
          icon={<Mail className="size-5" />}
          title="No drafts yet"
          action={
            <Link href="/app/people" className="inline-flex h-9 items-center rounded-lg bg-brand-600 px-3.5 text-sm font-medium text-white hover:bg-brand-700">
              Pick people to write to
            </Link>
          }
        >
          Select founders on the People page and we&apos;ll write a short email to each, built only from what you share.
        </EmptyState>
      </div>
    );
  }

  return (
    <div className="flex min-h-full flex-col">
      <DraftsHeader list={list} />
      <div className="grid flex-1 lg:grid-cols-[300px_1fr]">
        <ul className="scroll-thin border-r border-line bg-white max-lg:max-h-56 max-lg:overflow-y-auto max-lg:border-b lg:h-[calc(100dvh-73px)] lg:overflow-y-auto" aria-label="Drafts">
          {list.map((d) => {
            const p = people.get(d.personId)!;
            const c = companies.get(p.companyId)!;
            return (
              <li key={d.personId}>
                <button
                  onClick={() => router.replace(`/app/drafts?person=${d.personId}`, { scroll: false })}
                  aria-current={d.personId === activeId}
                  className={cn("flex w-full items-center gap-3 border-b border-line/70 px-4 py-3 text-left transition-colors", d.personId === activeId ? "bg-brand-50" : "hover:bg-slate-50")}
                >
                  <Avatar name={p.name} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-ink">{p.name}</span>
                    <span className="block truncate text-xs text-muted">{c.name}</span>
                  </span>
                  <Badge tone={STATUS_TONE[d.status]}>{d.status}</Badge>
                </button>
              </li>
            );
          })}
        </ul>
        {active && <Editor key={active.personId} draft={active} person={people.get(active.personId)!} company={companies.get(people.get(active.personId)!.companyId)!} />}
      </div>
    </div>
  );
}

function DraftsHeader({ list }: { list: Draft[] }) {
  const { people, companies } = useLookup();
  const profile = useStore((s) => s.profile);
  const approve = useStore((s) => s.approve);
  const settings = useStore((s) => s.settings);
  const markSent = useStore((s) => s.markSent);
  const [sending, setSending] = useState(false);

  const clean = list.filter((d) => {
    if (d.status !== "draft" || !profile) return false;
    const p = people.get(d.personId)!;
    return truthCheck(`${d.subject}\n${d.body}`, profile, p, companies.get(p.companyId)!).length === 0;
  });
  const approved = list.filter((d) => d.status === "approved");

  const sendApproved = async () => {
    if (!settings.testInbox) return toast("Add your own email as the test inbox in Settings first.", "error");
    setSending(true);
    let ok = 0;
    for (const d of approved) {
      const p = people.get(d.personId)!;
      const res = await fetch("/api/send", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ to: settings.testInbox, subject: d.subject, body: d.body, fromName: profile?.name, intendedFor: { name: p.name, email: d.to ?? p.email.best?.address } }) });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        ok++;
        markSent(d.personId, { at: Date.now(), to: data.deliveredTo, via: data.mode === "smtp" ? "your SMTP" : "the Ethereal sandbox (never delivered)", link: data.previewUrl ?? undefined });
      } else {
        toast(data.error ?? "A test send failed.", "error");
        break;
      }
    }
    setSending(false);
    if (ok) toast(`${ok} test email${ok > 1 ? "s" : ""} sent. Nothing went to founders.`, "success");
  };

  return (
    <PageHeader
      title="Drafts"
      subtitle={`${list.length} drafts · ${approved.length} approved · ${list.filter((d) => d.status === "sent").length} sent as tests`}
      actions={
        <>
          <Button size="sm" variant="secondary" disabled={!clean.length} icon={<ShieldCheck className="size-3.5" />} onClick={() => clean.forEach((d) => approve(d.personId, Date.now()))}>
            Approve {clean.length} clean
          </Button>
          <Button size="sm" variant="primary" disabled={!approved.length} loading={sending} icon={<Send className="size-3.5" />} onClick={sendApproved}>
            Test-send {approved.length} approved
          </Button>
        </>
      }
    />
  );
}

function Editor({ draft, person, company }: { draft: Draft; person: Person; company: Company }) {
  const profile = useStore((s) => s.profile)!;
  const settings = useStore((s) => s.settings);
  const setSettings = useStore((s) => s.setSettings);
  const saveDraft = useStore((s) => s.saveDraft);
  const patchDraft = useStore((s) => s.patchDraft);
  const removeDraft = useStore((s) => s.removeDraft);
  const approve = useStore((s) => s.approve);
  const markSent = useStore((s) => s.markSent);
  const { byPerson } = useMatches();
  const match = byPerson.get(person.id);
  const router = useRouter();

  const [sending, setSending] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [suggestion, setSuggestion] = useState<{ subject: string; body: string; issues: TruthIssue[] } | null>(null);
  const [pendingRegen, setPendingRegen] = useState<RegenPatch | null>(null);
  const [inbox, setInbox] = useState(settings.testInbox);

  const to = draft.to ?? person.email.best?.address ?? "";
  const issues = useMemo(() => truthCheck(`${draft.subject}\n${draft.body}`, profile, person, company), [draft.subject, draft.body, profile, person, company]);
  const words = draft.body.split(/\s+/).filter(Boolean).length;

  const applyRegenerate = (patch: RegenPatch) => {
    if (!match) return;
    const next = makeDraft({ profile, person, company, match, tone: patch.tone ?? draft.tone, length: patch.length ?? draft.length, variant: patch.variant ?? draft.variant, signature: settings.signature, now: Date.now() });
    saveDraft({ ...next, createdAt: draft.createdAt, to: draft.to, status: draft.status === "sent" ? "sent" : "draft" });
    setSuggestion(null);
  };

  const regenerate = (patch: RegenPatch) => {
    if (draft.edited) setPendingRegen(patch);
    else applyRegenerate(patch);
  };

  const edit = (patch: Partial<Draft>) => patchDraft(person.id, { ...patch, edited: true, updatedAt: Date.now(), status: draft.status === "approved" ? "draft" : draft.status });

  const sendTest = async () => {
    const target = settings.testInbox;
    if (!target) return toast("Add your own email as the test inbox first.", "error");
    setSending(true);
    try {
      const res = await fetch("/api/send", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ to: target, subject: draft.subject, body: draft.body, fromName: profile.name, intendedFor: { name: person.name, email: to } }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Send failed");
      markSent(person.id, { at: Date.now(), to: data.deliveredTo, via: data.mode === "smtp" ? "your SMTP" : "the Ethereal sandbox (never delivered)", link: data.previewUrl ?? undefined });
      toast(
        data.mode === "smtp" ? `Test email sent to your inbox (${data.deliveredTo}). ${person.firstName} received nothing.` : `Test email captured by the Ethereal sandbox. Nothing was delivered to anyone, including ${person.firstName}.`,
        "success",
        data.previewUrl ? { label: "See the email exactly as sent", href: data.previewUrl } : undefined,
      );
    } catch (e) {
      toast(e instanceof Error ? e.message : "Send failed", "error");
    } finally {
      setSending(false);
    }
  };

  const openGmail = () => {
    if (!settings.testInbox) return toast("Add your own email as the test inbox first.", "error");
    window.open(gmailComposeUrl(settings.testInbox, `[TEST] ${draft.subject}`, `[Test send: meant for ${person.name} <${to}>]\n\n${draft.body}`), "_blank", "noopener");
    markSent(person.id, { at: Date.now(), to: settings.testInbox, via: "Gmail compose (you press send)" });
  };

  const rewrite = async () => {
    setAiBusy(true);
    try {
      const raw = await runAi(settings.engine, polishMessages({ subject: draft.subject, body: draft.body }, draft.factsUsed, draft.tone), { webllmModel: settings.webllmModel, ollamaModel: settings.ollamaModel, json: true });
      const parsed = parseJsonLoose<{ subject?: string; body?: string }>(raw);
      if (!parsed?.body) throw new Error("The model did not return a usable draft.");
      const subject = parsed.subject?.trim() || draft.subject;
      setSuggestion({ subject, body: parsed.body.trim(), issues: truthCheck(`${subject}\n${parsed.body}`, profile, person, company) });
    } catch (e) {
      toast(e instanceof Error ? e.message : "AI rewrite failed", "error");
    } finally {
      setAiBusy(false);
    }
  };

  return (
    <div className="grid gap-0 xl:grid-cols-[1fr_320px]">
      <div className="min-w-0 p-5 md:p-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <Avatar name={person.name} />
            <div>
              <p className="font-semibold text-ink">{person.name}</p>
              <p className="text-[13px] text-muted">
                {person.role} · {company.name}
                {match && <> · {match.connection}</>}
              </p>
            </div>
          </div>
          <div className="flex gap-1.5">
            <Link href={`/app/people?person=${person.id}`} className="inline-flex h-8 items-center rounded-lg px-2.5 text-[13px] font-medium text-slate-600 hover:bg-slate-100">
              Profile
            </Link>
            <Button
              size="sm"
              variant="ghost"
              icon={<Trash2 className="size-3.5" />}
              onClick={() => {
                removeDraft(person.id);
                router.replace("/app/drafts");
              }}
              aria-label="Delete draft"
            />
          </div>
        </div>

        <div className="mt-5 space-y-3 rounded-xl border border-line bg-white p-4 shadow-[0_1px_2px_rgb(15_23_42_/_0.04)]">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="w-16 text-[13px] text-muted">To</span>
            <select value={to} onChange={(e) => patchDraft(person.id, { to: e.target.value })} className="h-8 max-w-full rounded-lg border border-line bg-white px-2 font-mono text-[13px]" aria-label="Recipient address">
              {person.email.candidates.map((c) => (
                <option key={c.address} value={c.address}>
                  {c.address} ({Math.round(c.confidence * 100)}%)
                </option>
              ))}
            </select>
            {person.email.candidates.find((c) => c.address === to) && <EmailStatus status={person.email.candidates.find((c) => c.address === to)!.status} />}
          </div>
          <div className="flex flex-wrap items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-[13px] text-amber-900">
            <ShieldCheck className="size-4 shrink-0" />
            {settings.testInbox ? (
              <span>
                Test mode: nothing ever goes to {person.firstName}. &ldquo;Send test&rdquo; uses a sandbox inbox (or your own SMTP if configured); &ldquo;Open in Gmail&rdquo; addresses it to <b>{settings.testInbox}</b>.
              </span>
            ) : (
              <span className="flex flex-1 flex-wrap items-center gap-2">
                Test mode: add your own email to receive test sends.
                <Input type="email" value={inbox} onChange={(e) => setInbox(e.target.value)} placeholder="you@example.com" className="h-8 w-56" aria-label="Your test inbox" />
                <Button size="sm" onClick={() => /\S+@\S+\.\S+/.test(inbox) && setSettings({ testInbox: inbox.trim() })}>
                  Save
                </Button>
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <span className="w-16 text-[13px] text-muted">Subject</span>
            <Input value={draft.subject} onChange={(e) => edit({ subject: e.target.value })} aria-label="Subject" />
          </div>
          <Textarea rows={15} value={draft.body} onChange={(e) => edit({ body: e.target.value })} aria-label="Email body" className="font-[450]" />
          <div className="flex flex-wrap items-center gap-2">
            <Segmented label="Tone" size="sm" value={draft.tone} onChange={(tone) => regenerate({ tone })} options={[{ value: "warm", label: "Warm" }, { value: "direct", label: "Direct" }, { value: "formal", label: "Formal" }]} />
            <Segmented label="Length" size="sm" value={draft.length} onChange={(length) => regenerate({ length })} options={[{ value: "short", label: "Short" }, { value: "standard", label: "Standard" }]} />
            <Button size="sm" variant="ghost" icon={<RefreshCw className="size-3.5" />} onClick={() => regenerate({ variant: draft.variant + 1 })}>
              New wording
            </Button>
            <Button size="sm" variant="subtle" icon={<Wand2 className="size-3.5" />} loading={aiBusy} disabled={settings.engine === "rules"} onClick={rewrite} title={settings.engine === "rules" ? "Choose an AI engine in Settings" : "Rewrite with an open-source model"}>
              Rewrite with AI
            </Button>
            <span className={cn("ml-auto text-xs tabular-nums", words > 160 ? "text-amber-700" : "text-muted")}>{words} words</span>
          </div>
        </div>

        {suggestion && (
          <div className="mt-4 animate-rise rounded-xl border border-violet-200 bg-violet-50/50 p-4">
            <p className="flex items-center gap-1.5 text-[13px] font-semibold text-violet-900">
              <Sparkles className="size-4" /> AI suggestion ({settings.engine === "webllm" ? "on-device model" : "local Ollama"})
            </p>
            <p className="mt-2 text-sm font-medium text-ink">{suggestion.subject}</p>
            <pre className="mt-1 font-sans text-sm whitespace-pre-wrap text-slate-700">{suggestion.body}</pre>
            {suggestion.issues.length > 0 ? (
              <ul className="mt-3 space-y-1 text-[13px] text-amber-900">
                {suggestion.issues.map((i) => (
                  <li key={i.kind + i.text} className="flex gap-1.5">
                    <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                    {i.message}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 flex items-center gap-1.5 text-[13px] text-emerald-700">
                <CheckCircle2 className="size-3.5" /> Every claim traces to a known fact.
              </p>
            )}
            <div className="mt-3 flex gap-2">
              <Button size="sm" variant="primary" onClick={() => { patchDraft(person.id, { subject: suggestion.subject, body: suggestion.body, engine: settings.engine, edited: true, updatedAt: Date.now() }); setSuggestion(null); }}>
                Use this
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setSuggestion(null)}>
                Discard
              </Button>
            </div>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button variant={draft.status === "approved" ? "subtle" : "secondary"} icon={<CheckCircle2 className="size-4" />} disabled={draft.status !== "draft"} onClick={() => approve(person.id, Date.now())}>
            {draft.status === "draft" ? "Approve" : draft.status === "approved" ? "Approved" : "Sent"}
          </Button>
          <Button variant="primary" icon={<Send className="size-4" />} loading={sending} onClick={sendTest}>
            Send test to me
          </Button>
          <Button variant="secondary" icon={<ExternalLink className="size-4" />} onClick={openGmail}>
            Open in Gmail (to me)
          </Button>
          <Button
            variant="ghost"
            icon={<Copy className="size-4" />}
            onClick={async () => {
              await navigator.clipboard.writeText(`Subject: ${draft.subject}\n\n${draft.body}`);
              toast("Copied to clipboard.", "success");
            }}
          >
            Copy
          </Button>
        </div>
      </div>

      <aside className="space-y-4 border-line bg-white p-5 xl:min-h-[calc(100dvh-73px)] xl:border-l">
        <div>
          <h3 className="text-[13px] font-semibold tracking-wide text-slate-500 uppercase">Truth check</h3>
          {issues.length ? (
            <ul className="mt-2 space-y-1.5 text-[13px] text-amber-900">
              {issues.map((i) => (
                <li key={i.kind + i.text} className="flex gap-1.5 rounded-lg bg-amber-50 px-2.5 py-2">
                  <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                  {i.message}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 flex gap-1.5 rounded-lg bg-emerald-50 px-2.5 py-2 text-[13px] text-emerald-800">
              <CheckCircle2 className="mt-0.5 size-3.5 shrink-0" /> Every school, company, number and name in this email is in your profile or {person.firstName}&apos;s sourced record.
            </p>
          )}
        </div>
        <div>
          <h3 className="text-[13px] font-semibold tracking-wide text-slate-500 uppercase">Facts used</h3>
          <ul className="mt-2 space-y-2">
            {draft.factsUsed.map((f) => (
              <li key={f.id} className="text-[13px] text-slate-700">
                <Badge tone={f.origin === "you" ? "violet" : f.origin === "them" ? "brand" : "neutral"} className="mr-1.5">
                  {f.origin === "you" ? "You" : f.origin === "them" ? person.firstName : company.name}
                </Badge>
                {f.text} {f.source && <SourceLink href={f.source}>source</SourceLink>}
              </li>
            ))}
          </ul>
        </div>
        {match && (
          <div>
            <h3 className="text-[13px] font-semibold tracking-wide text-slate-500 uppercase">Other things you share</h3>
            <ul className="mt-2 space-y-1 text-[13px] text-slate-600">
              {match.reasons.slice(0, 6).map((r) => (
                <li key={r.label}>• {r.detail}</li>
              ))}
            </ul>
          </div>
        )}
        <p className="flex items-start gap-1.5 text-xs text-muted">
          <Inbox className="mt-0.5 size-3.5 shrink-0" /> Written by {draft.engine === "rules" ? "the rule-based composer" : draft.engine === "webllm" ? "an on-device open-source model" : "a local open-source model"}; nothing here was sent to a paid API.
        </p>
      </aside>

      <ConfirmDialog
        open={pendingRegen !== null}
        title="Replace your edits?"
        confirmLabel="Replace draft"
        cancelLabel="Keep my edits"
        onCancel={() => setPendingRegen(null)}
        onConfirm={() => {
          if (pendingRegen) applyRegenerate(pendingRegen);
          setPendingRegen(null);
        }}
      >
        You&apos;ve edited this draft. Changing the tone, length or wording writes a fresh version from your facts and replaces your changes.
      </ConfirmDialog>
    </div>
  );
}
