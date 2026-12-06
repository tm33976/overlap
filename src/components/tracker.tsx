"use client";

import { BellRing, Download, ExternalLink, KanbanSquare, MessageSquarePlus, Reply, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { composeFollowUp } from "@/lib/compose";
import { useStore } from "@/lib/store";
import type { Outcome, Outreach, Stage } from "@/lib/types";
import { formatDate, timeAgo, toast, useLookup, useNow } from "@/lib/use-data";
import { PageHeader } from "./app-shell";
import { Avatar, Badge, Button, EmptyState, Segmented, Textarea, cn } from "./ui";

const STAGES: { id: Stage; label: string; hint: string }[] = [
  { id: "to-send", label: "To send", hint: "Drafted or approved" },
  { id: "sent", label: "Sent", hint: "Waiting for a reply" },
  { id: "replied", label: "Replied", hint: "They wrote back" },
  { id: "meeting", label: "Meeting", hint: "Call or chat booked" },
  { id: "closed", label: "Closed", hint: "Offer, referral or no" },
];

const OUTCOMES: { id: Outcome; label: string; tone: "green" | "brand" | "neutral" | "red" | "amber" }[] = [
  { id: "offer", label: "Offer / trial", tone: "green" },
  { id: "referred", label: "Referred on", tone: "brand" },
  { id: "not-now", label: "Not now", tone: "amber" },
  { id: "no-reply", label: "No reply", tone: "neutral" },
  { id: "bounced", label: "Bounced", tone: "red" },
];

const DAY = 86_400_000;

export function TrackerView() {
  const { people, companies } = useLookup();
  const outreach = useStore((s) => s.outreach);
  const setStage = useStore((s) => s.setStage);
  const now = useNow();
  const [view, setView] = useState<"board" | "table">("board");
  const [openId, setOpenId] = useState<string | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);

  const items = useMemo(() => Object.values(outreach).filter((o) => people.has(o.personId)), [outreach, people]);
  const sent = items.filter((o) => o.sentAt).length;
  const replied = items.filter((o) => ["replied", "meeting"].includes(o.stage) || (o.stage === "closed" && ["offer", "referred", "not-now"].includes(o.outcome ?? ""))).length;
  const meetings = items.filter((o) => o.stage === "meeting" || o.outcome === "offer").length;
  const due = items.filter((o) => o.stage === "sent" && o.followUpAt && now && o.followUpAt <= now);

  const exportCsv = () => {
    const rows = [["Name", "Company", "Role", "Email", "Stage", "Outcome", "Sent at", "Follow up", "Notes"]];
    for (const o of items) {
      const p = people.get(o.personId)!;
      rows.push([p.name, companies.get(p.companyId)!.name, p.role, o.sentTo ? `${p.email.best?.address ?? ""}` : "", o.stage, o.outcome ?? "", o.sentAt ? new Date(o.sentAt).toISOString() : "", o.followUpAt ? new Date(o.followUpAt).toISOString() : "", o.notes]);
    }
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "overlap-outreach.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!items.length) {
    return (
      <div className="min-h-full">
        <PageHeader title="Tracker" subtitle="Who you contacted and what happened next" />
        <EmptyState
          icon={<KanbanSquare className="size-5" />}
          title="Nothing to track yet"
          action={
            <Link href="/app/people" className="inline-flex h-9 items-center rounded-lg bg-brand-600 px-3.5 text-sm font-medium text-white hover:bg-brand-700">
              Write your first emails
            </Link>
          }
        >
          Every draft, test send, reply and meeting shows up here, with follow-up reminders.
        </EmptyState>
      </div>
    );
  }

  const open = openId ? outreach[openId] : null;

  return (
    <div className="min-h-full">
      <PageHeader
        title="Tracker"
        subtitle="Who you contacted and what happened next"
        actions={
          <>
            <Segmented label="View" size="sm" value={view} onChange={setView} options={[{ value: "board", label: "Board" }, { value: "table", label: "Table" }]} />
            <Button size="sm" icon={<Download className="size-3.5" />} onClick={exportCsv}>
              Export CSV
            </Button>
          </>
        }
      />
      <div className="grid grid-cols-2 gap-3 px-5 pt-5 md:grid-cols-5 md:px-7" aria-label="Outreach stats">
        <Stat label="Contacted" value={sent} />
        <Stat label="Replied" value={replied} />
        <Stat label="Reply rate" value={sent ? `${Math.round((replied / sent) * 100)}%` : "–"} />
        <Stat label="Meetings" value={meetings} />
        <Stat label="Follow-ups due" value={due.length} highlight={due.length > 0} />
      </div>

      {view === "board" ? (
        <div className="grid gap-3 overflow-x-auto p-5 md:grid-cols-5 md:px-7">
          {STAGES.map((s) => {
            const col = items.filter((o) => o.stage === s.id).sort((a, b) => (b.events.at(-1)?.at ?? 0) - (a.events.at(-1)?.at ?? 0));
            return (
              <section
                key={s.id}
                aria-label={s.label}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragging) setStage(dragging, s.id, Date.now());
                  setDragging(null);
                }}
                className={cn("min-h-40 rounded-xl bg-slate-100/70 p-2", dragging && "ring-2 ring-brand-200")}
              >
                <header className="flex items-baseline justify-between px-1.5 pt-1 pb-2">
                  <h2 className="text-[13px] font-semibold text-ink">{s.label}</h2>
                  <span className="text-xs text-muted">{col.length}</span>
                </header>
                <div className="space-y-2">
                  {col.map((o) => {
                    const p = people.get(o.personId)!;
                    const isDue = o.stage === "sent" && o.followUpAt && now && o.followUpAt <= now;
                    return (
                      <button
                        key={o.personId}
                        draggable
                        onDragStart={() => setDragging(o.personId)}
                        onDragEnd={() => setDragging(null)}
                        onClick={() => setOpenId(o.personId)}
                        className="block w-full rounded-lg border border-line bg-white p-2.5 text-left shadow-[0_1px_2px_rgb(15_23_42_/_0.05)] hover:border-slate-300"
                      >
                        <div className="flex items-center gap-2">
                          <Avatar name={p.name} size="sm" />
                          <div className="min-w-0">
                            <p className="truncate text-[13px] font-medium text-ink">{p.name}</p>
                            <p className="truncate text-xs text-muted">{companies.get(p.companyId)!.name}</p>
                          </div>
                        </div>
                        <div className="mt-2 flex flex-wrap items-center gap-1">
                          {isDue && (
                            <Badge tone="amber">
                              <BellRing className="size-3" /> Follow up
                            </Badge>
                          )}
                          {o.stage === "closed" && o.outcome && <Badge tone={OUTCOMES.find((x) => x.id === o.outcome)!.tone}>{OUTCOMES.find((x) => x.id === o.outcome)!.label}</Badge>}
                          <span className="text-[11px] text-muted">{o.events.at(-1) ? timeAgo(o.events.at(-1)!.at, now) : ""}</span>
                        </div>
                      </button>
                    );
                  })}
                  {!col.length && <p className="px-1.5 pb-2 text-xs text-muted">{s.hint}</p>}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <div className="overflow-x-auto p-5 md:px-7">
          <table className="card w-full min-w-[720px] overflow-hidden text-left text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="px-4 py-2.5 font-medium">Person</th>
                <th className="py-2.5 font-medium">Stage</th>
                <th className="py-2.5 font-medium">Last activity</th>
                <th className="py-2.5 font-medium">Follow-up</th>
                <th className="py-2.5 pr-4 font-medium">Notes</th>
              </tr>
            </thead>
            <tbody>
              {items.map((o) => {
                const p = people.get(o.personId)!;
                return (
                  <tr key={o.personId} onClick={() => setOpenId(o.personId)} className="cursor-pointer border-t border-line hover:bg-slate-50">
                    <td className="px-4 py-2.5">
                      <p className="font-medium text-ink">{p.name}</p>
                      <p className="text-xs text-muted">{companies.get(p.companyId)!.name}</p>
                    </td>
                    <td className="py-2.5">{STAGES.find((s) => s.id === o.stage)!.label}</td>
                    <td className="py-2.5 text-[13px] text-slate-600">{o.events.at(-1)?.text}</td>
                    <td className="py-2.5 text-[13px] text-slate-600">{o.followUpAt ? formatDate(o.followUpAt) : "–"}</td>
                    <td className="max-w-48 truncate py-2.5 pr-4 text-[13px] text-slate-600">{o.notes || "–"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {open && <Detail key={open.personId} o={open} onClose={() => setOpenId(null)} />}
    </div>
  );
}

function Stat({ label, value, highlight }: { label: string; value: number | string; highlight?: boolean }) {
  return (
    <div className={cn("card px-4 py-3", highlight && "border-amber-200 bg-amber-50")}>
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-0.5 text-2xl font-semibold tracking-tight text-ink tabular-nums">{value}</p>
    </div>
  );
}

function Detail({ o, onClose }: { o: Outreach; onClose: () => void }) {
  const { people, companies } = useLookup();
  const p = people.get(o.personId)!;
  const c = companies.get(p.companyId)!;
  const profile = useStore((s) => s.profile)!;
  const drafts = useStore((s) => s.drafts);
  const setStage = useStore((s) => s.setStage);
  const setNotes = useStore((s) => s.setNotes);
  const setFollowUp = useStore((s) => s.setFollowUp);
  const addNote = useStore((s) => s.addNote);
  const saveDraft = useStore((s) => s.saveDraft);
  const now = useNow();
  const router = useRouter();
  const [note, setNote] = useState("");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const followUp = o.stage === "sent" ? { kind: "nudge" as const, label: "Write follow-up" } : o.stage === "replied" ? { kind: "reply" as const, label: "Write reply" } : o.stage === "meeting" ? { kind: "thanks" as const, label: "Write thank-you" } : null;
  const writeFollowUp = (at: number) => {
    if (!followUp) return;
    const original = drafts[p.id];
    const f = composeFollowUp(profile, p, c, original?.subject ?? `Engineering at ${c.name}`, original?.tone ?? "warm", followUp.kind);
    saveDraft({ personId: p.id, subject: f.subject, body: f.body, tone: original?.tone ?? "warm", length: "short", variant: 0, engine: "rules", factsUsed: [], status: "draft", edited: false, to: original?.to, createdAt: at, updatedAt: at });
    addNote(p.id, `${followUp.label.replace(/^Write /, "")} drafted`.replace(/^./, (ch) => ch.toUpperCase()), at);
    toast("Draft ready. Review it before sending.", "success");
    router.push(`/app/drafts?person=${p.id}`);
  };

  return (
    <div className="fixed inset-0 z-40 flex justify-end" role="dialog" aria-modal="true" aria-label={`${p.name} outreach`}>
      <button className="absolute inset-0 animate-fade-in bg-slate-900/20" onClick={onClose} aria-label="Close" />
      <aside className="scroll-thin relative h-full w-full max-w-md animate-rise overflow-y-auto bg-white p-5 shadow-2xl">
        <div className="flex items-start gap-3">
          <Avatar name={p.name} />
          <div className="flex-1">
            <p className="font-semibold text-ink">{p.name}</p>
            <p className="text-[13px] text-muted">
              {p.role} · {c.name}
            </p>
          </div>
          <button onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100" aria-label="Close">
            <X className="size-5" />
          </button>
        </div>

        <h3 className="mt-5 mb-2 text-[13px] font-semibold text-slate-500 uppercase">Stage</h3>
        <div className="flex flex-wrap gap-1.5">
          {STAGES.map((s) => (
            <button key={s.id} onClick={() => setStage(p.id, s.id, Date.now())} aria-pressed={o.stage === s.id} className={cn("rounded-full border px-2.5 py-1 text-[13px]", o.stage === s.id ? "border-brand-300 bg-brand-50 text-brand-700" : "border-line text-slate-600 hover:border-slate-300")}>
              {s.label}
            </button>
          ))}
        </div>
        {o.stage === "closed" && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {OUTCOMES.map((x) => (
              <button key={x.id} onClick={() => setStage(p.id, "closed", Date.now(), x.id)} aria-pressed={o.outcome === x.id} className={cn("rounded-full border px-2.5 py-1 text-xs", o.outcome === x.id ? "border-slate-400 bg-slate-100 text-ink" : "border-line text-slate-600")}>
                {x.label}
              </button>
            ))}
          </div>
        )}

        <div className="mt-4 flex flex-wrap gap-2">
          {o.stage === "sent" && (
            <Button size="sm" variant="secondary" icon={<Reply className="size-3.5" />} onClick={() => setStage(p.id, "replied", Date.now())}>
              They replied
            </Button>
          )}
          {o.sentAt && followUp && (
            <Button size="sm" variant="subtle" icon={<MessageSquarePlus className="size-3.5" />} onClick={() => writeFollowUp(Date.now())}>
              {followUp.label}
            </Button>
          )}
          {!o.sentAt && drafts[p.id] && (
            <Link href={`/app/drafts?person=${p.id}`} className="inline-flex h-8 items-center rounded-lg bg-brand-600 px-2.5 text-[13px] font-medium text-white hover:bg-brand-700">
              Open draft
            </Link>
          )}
        </div>

        <h3 className="mt-5 mb-2 text-[13px] font-semibold text-slate-500 uppercase">Follow-up reminder</h3>
        <div className="flex items-center gap-2">
          <input
            type="date"
            value={o.followUpAt ? new Date(o.followUpAt).toISOString().slice(0, 10) : ""}
            onChange={(e) => setFollowUp(p.id, e.target.value ? new Date(e.target.value + "T09:00:00").getTime() : null)}
            className="h-9 rounded-lg border border-line px-2.5 text-sm"
            aria-label="Follow-up date"
          />
          {o.followUpAt && now > 0 && <span className={cn("text-xs", o.followUpAt <= now ? "text-amber-700" : "text-muted")}>{o.followUpAt <= now ? "Due now" : `In ${Math.ceil((o.followUpAt - now) / DAY)} days`}</span>}
        </div>

        <h3 className="mt-5 mb-2 text-[13px] font-semibold text-slate-500 uppercase">Notes</h3>
        <Textarea rows={3} value={o.notes} onChange={(e) => setNotes(p.id, e.target.value)} placeholder="What did they say? Who did they refer you to?" aria-label="Notes" />

        <h3 className="mt-5 mb-2 text-[13px] font-semibold text-slate-500 uppercase">Timeline</h3>
        <form
          className="mb-3 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (note.trim()) {
              addNote(p.id, note.trim(), Date.now());
              setNote("");
            }
          }}
        >
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Log an update…" className="h-8 flex-1 rounded-lg border border-line px-2.5 text-[13px]" aria-label="Log an update" />
          <Button size="sm" type="submit">
            Add
          </Button>
        </form>
        <ol className="relative space-y-3 border-l border-line pl-4">
          {[...o.events].reverse().map((e, i) => (
            <li key={i} className="text-[13px]">
              <span className="absolute -left-[5px] mt-1.5 size-2.5 rounded-full border-2 border-white bg-brand-500" />
              <p className="text-ink">{e.text}</p>
              <p className="text-xs text-muted">
                {formatDate(e.at)} · {timeAgo(e.at, now)}
                {e.link && (
                  <a href={e.link} target="_blank" rel="noreferrer" className="ml-2 inline-flex items-center gap-0.5 text-brand-700 hover:underline">
                    view email <ExternalLink className="size-3" />
                  </a>
                )}
              </p>
            </li>
          ))}
        </ol>
      </aside>
    </div>
  );
}
