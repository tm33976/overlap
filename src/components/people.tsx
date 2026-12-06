"use client";

import { Check, Hammer, Mail, Search, SlidersHorizontal, Users } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { makeDraft } from "@/lib/drafts";
import { SECTORS, type Sector } from "@/lib/normalize";
import { useStore } from "@/lib/store";
import type { Match, Person } from "@/lib/types";
import { toast, useDb, useLookup, useMatches } from "@/lib/use-data";
import { PageHeader } from "./app-shell";
import { ProfilePanel } from "./profile-panel";
import { Avatar, Badge, Button, EmailStatus, EmptyState, Input, ScoreBar, Segmented, cn } from "./ui";

type ConnectionFilter = "all" | "alumni" | "group" | "colleague" | "hometown" | "stack";

const CONNECTION_KINDS: Record<Exclude<ConnectionFilter, "all">, string[]> = {
  alumni: ["school"],
  group: ["school", "school-group"],
  colleague: ["company", "worked-there"],
  hometown: ["hometown"],
  stack: ["stack", "oss"],
};

const PERSONAL = new Set(["school", "company", "hometown", "worked-there", "school-group"]);

export function PeopleView() {
  const db = useDb();
  const { people, companies } = useLookup();
  const { matches, byPerson } = useMatches();
  const router = useRouter();
  const params = useSearchParams();
  const openId = params.get("person");

  const profile = useStore((s) => s.profile);
  const drafts = useStore((s) => s.drafts);
  const selected = useStore((s) => s.selected);
  const setSelected = useStore((s) => s.setSelected);
  const toggleSelected = useStore((s) => s.toggleSelected);
  const saveDraft = useStore((s) => s.saveDraft);
  const settings = useStore((s) => s.settings);

  const [query, setQuery] = useState("");
  const [sector, setSector] = useState<Sector | "all">("all");
  const [connection, setConnection] = useState<ConnectionFilter>("all");
  const [technicalOnly, setTechnicalOnly] = useState(false);
  const [view, setView] = useState<"table" | "cards">("table");

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return matches
      .map((m, i) => ({ m, rank: i + 1, p: people.get(m.personId)!, c: companies.get(people.get(m.personId)!.companyId)! }))
      .filter(({ m, p, c }) => {
        if (sector !== "all" && c.sector !== sector) return false;
        if (technicalOnly && !p.technical) return false;
        if (connection !== "all" && !m.reasons.some((r) => CONNECTION_KINDS[connection].includes(r.kind))) return false;
        if (!q) return true;
        return [p.name, p.role, c.name, c.oneLiner, m.connection, ...p.education.map((e) => e.school), ...p.experience.map((e) => e.company)].join(" ").toLowerCase().includes(q);
      });
  }, [matches, people, companies, query, sector, connection, technicalOnly]);

  const open = (id: string | null) => router.replace(id ? `/app/people?person=${id}` : "/app/people", { scroll: false });

  const draftFor = (ids: string[]) => {
    if (!profile) return;
    const now = Date.now();
    let made = 0;
    for (const id of ids) {
      if (drafts[id]) continue;
      const person = people.get(id);
      const match = byPerson.get(id);
      if (!person || !match) continue;
      saveDraft(makeDraft({ profile, person, company: companies.get(person.companyId)!, match, signature: settings.signature, now }));
      made++;
    }
    setSelected([]);
    toast(made ? `${made} draft${made > 1 ? "s" : ""} written from shared facts. Review before sending.` : "Those people already have drafts.", made ? "success" : "info");
    router.push(ids.length === 1 ? `/app/drafts?person=${ids[0]}` : "/app/drafts");
  };

  const openPerson = openId ? people.get(openId) : undefined;
  const allVisibleSelected = rows.length > 0 && rows.every((r) => selected.includes(r.p.id));

  return (
    <div className="min-h-full">
      <PageHeader
        title="People"
        subtitle={
          <>
            <span className="font-medium text-ink">{matches.length}</span> founders from <span className="font-medium text-ink">{db.stats.recommendable}</span> Indian startups, ranked for you
          </>
        }
        actions={
          <>
            <Segmented
              label="View"
              size="sm"
              value={view}
              onChange={setView}
              options={[
                { value: "table", label: "Table" },
                { value: "cards", label: "Cards" },
              ]}
            />
            <Button variant="primary" size="sm" icon={<Mail className="size-3.5" />} onClick={() => draftFor(selected.length ? selected : matches.slice(0, 10).map((m) => m.personId))}>
              {selected.length ? `Draft ${selected.length} email${selected.length > 1 ? "s" : ""}` : "Draft top 10"}
            </Button>
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-2 border-b border-line bg-white px-5 py-3 md:px-7">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-slate-400" aria-hidden />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search people, companies, schools…" className="pl-8" aria-label="Search people" />
        </div>
        <SlidersHorizontal className="ml-1 size-4 text-slate-400" aria-hidden />
        <select value={sector} onChange={(e) => setSector(e.target.value as Sector | "all")} aria-label="Sector" className="h-9 rounded-lg border border-line bg-white px-2.5 text-[13px] text-ink">
          <option value="all">All sectors</option>
          {(Object.keys(SECTORS) as Sector[]).map((s) => (
            <option key={s} value={s}>
              {SECTORS[s]}
            </option>
          ))}
        </select>
        <select value={connection} onChange={(e) => setConnection(e.target.value as ConnectionFilter)} aria-label="Connection" className="h-9 rounded-lg border border-line bg-white px-2.5 text-[13px] text-ink">
          <option value="all">Any connection</option>
          <option value="alumni">Same school</option>
          <option value="group">Same school group (IITs, NITs…)</option>
          <option value="colleague">Same past company</option>
          <option value="hometown">Same hometown</option>
          <option value="stack">Same tech stack</option>
        </select>
        <label className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-white px-2.5 text-[13px] text-ink">
          <input type="checkbox" checked={technicalOnly} onChange={(e) => setTechnicalOnly(e.target.checked)} className="accent-brand-600" />
          Technical founders
        </label>
        <span className="ml-auto text-xs text-muted">
          {rows.length} of {matches.length}
        </span>
      </div>

      {rows.length === 0 ? (
        <EmptyState icon={<Users className="size-5" />} title="No one matches these filters">
          Try clearing the search or picking another sector.
        </EmptyState>
      ) : view === "table" ? (
        <div className="overflow-x-auto bg-white">
          <table className="w-full min-w-[880px] text-left text-sm">
            <thead className="sticky top-0 z-10 border-b border-line bg-slate-50/95 text-xs text-slate-500 backdrop-blur">
              <tr>
                <th className="w-12 py-2.5 pl-5 md:w-16 md:pl-7">
                  <input type="checkbox" aria-label="Select all visible" checked={allVisibleSelected} onChange={() => setSelected(allVisibleSelected ? [] : rows.map((r) => r.p.id))} className="accent-brand-600" />
                </th>
                <th className="w-12 py-2.5 font-medium">Rank</th>
                <th className="py-2.5 font-medium">Person</th>
                <th className="py-2.5 font-medium">Company</th>
                <th className="py-2.5 font-medium">Connection</th>
                <th className="py-2.5 font-medium">Match</th>
                <th className="py-2.5 pr-5 font-medium md:pr-7">Email</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ m, rank, p, c }) => (
                <Row key={p.id} m={m} rank={rank} p={p} companyName={c.name} sector={SECTORS[c.sector]} starters={c.github?.starterIssues?.length ?? 0} selected={selected.includes(p.id)} drafted={Boolean(drafts[p.id])} onToggle={() => toggleSelected(p.id)} onOpen={() => open(p.id)} />
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid gap-3 p-5 sm:grid-cols-2 md:px-7 xl:grid-cols-3">
          {rows.map(({ m, rank, p, c }) => (
            <button key={p.id} onClick={() => open(p.id)} className="card flex flex-col p-4 text-left transition-shadow hover:shadow-md">
              <div className="flex items-start gap-3">
                <Avatar name={p.name} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-ink">
                    <span className="mr-1 text-xs text-muted">#{rank}</span>
                    {p.name}
                  </p>
                  <p className="truncate text-[13px] text-slate-600">
                    {p.role} · {c.name}
                  </p>
                </div>
                <ScoreBar score={m.score} />
              </div>
              <p className="mt-3 line-clamp-2 text-[13px] text-slate-600">{m.reasons[0]?.detail}</p>
              <div className="mt-3 flex flex-wrap gap-1">
                {m.reasons.slice(0, 3).map((r) => (
                  <Badge key={r.label} tone={PERSONAL.has(r.kind) ? "brand" : "neutral"}>
                    {r.label}
                  </Badge>
                ))}
              </div>
            </button>
          ))}
        </div>
      )}

      {openPerson && (
        <ProfilePanel
          person={openPerson}
          company={companies.get(openPerson.companyId)!}
          match={byPerson.get(openPerson.id)}
          hasDraft={Boolean(drafts[openPerson.id])}
          onClose={() => open(null)}
          onDraft={() => draftFor([openPerson.id])}
        />
      )}
    </div>
  );
}

function Row({ m, rank, p, companyName, sector, starters, selected, drafted, onToggle, onOpen }: { m: Match; rank: number; p: Person; companyName: string; sector: string; starters: number; selected: boolean; drafted: boolean; onToggle: () => void; onOpen: () => void }) {
  const extra = m.reasons.filter((r) => PERSONAL.has(r.kind)).length - 1;
  return (
    <tr className={cn("group border-b border-line/70 transition-colors hover:bg-brand-50/40", selected && "bg-brand-50/60")}>
      <td className="w-12 py-2.5 pl-5 md:w-16 md:pl-7">
        <input type="checkbox" checked={selected} onChange={onToggle} aria-label={`Select ${p.name}`} className="accent-brand-600" />
      </td>
      <td className="py-2.5 text-xs text-muted tabular-nums">{rank}</td>
      <td className="py-2.5">
        <button onClick={onOpen} className="flex items-center gap-2.5 text-left">
          <Avatar name={p.name} size="sm" />
          <span>
            <span className="block font-medium text-brand-700 group-hover:underline">{p.name}</span>
            <span className="block max-w-[240px] truncate text-xs text-muted">{p.role}</span>
          </span>
        </button>
      </td>
      <td className="py-2.5">
        <span className="block font-medium text-ink">{companyName}</span>
        <span className="block text-xs text-muted">
          {sector}
          {starters > 0 && (
            <span className="ml-1.5 inline-flex items-center gap-0.5 text-brand-700" title="Open issues you could fix before writing (see Earn the intro in the profile)">
              <Hammer className="size-3" /> {starters} open issue{starters === 1 ? "" : "s"}
            </span>
          )}
        </span>
      </td>
      <td className="py-2.5">
        <span className="inline-flex items-center gap-1.5 text-[13px] text-slate-700">
          {m.connection}
          {extra > 0 && <span className="text-xs text-muted">+{extra}</span>}
        </span>
      </td>
      <td className="py-2.5">
        <ScoreBar score={m.score} />
      </td>
      <td className="py-2.5 pr-5 md:pr-7">
        <span className="inline-flex items-center gap-2">
          {p.email.best ? <EmailStatus status={p.email.best.status} /> : <Badge tone="red">None</Badge>}
          {drafted && (
            <span className="inline-flex items-center gap-0.5 text-xs text-emerald-700" title="Draft written">
              <Check className="size-3" /> Draft
            </span>
          )}
        </span>
      </td>
    </tr>
  );
}
