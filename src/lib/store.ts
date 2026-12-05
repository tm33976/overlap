"use client";

import { create } from "zustand";
import { createJSONStorage, persist, type StateStorage } from "zustand/middleware";
import type { Draft, Outcome, Outreach, OutreachEvent, Profile, Settings, Stage } from "./types";

const DAY = 24 * 3600 * 1000;

const memory = new Map<string, string>();
const fallbackStorage: StateStorage = {
  getItem: (k) => memory.get(k) ?? null,
  setItem: (k, v) => void memory.set(k, v),
  removeItem: (k) => void memory.delete(k),
};

export const DEFAULT_SETTINGS: Settings = {
  testInbox: "",
  signature: "",
  engine: "rules",
  webllmModel: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
  ollamaModel: "phi4-mini",
  followUpDays: 4,
};

type State = {
  profile: Profile | null;
  drafts: Record<string, Draft>;
  outreach: Record<string, Outreach>;
  selected: string[];
  settings: Settings;

  setProfile: (p: Profile) => void;
  saveDraft: (d: Draft) => void;
  patchDraft: (personId: string, patch: Partial<Draft>) => void;
  removeDraft: (personId: string) => void;
  approve: (personId: string, at: number) => void;
  markSent: (personId: string, info: { at: number; to: string; via: string; link?: string }) => void;
  setStage: (personId: string, stage: Stage, at: number, outcome?: Outcome | null) => void;
  addNote: (personId: string, text: string, at: number) => void;
  setNotes: (personId: string, notes: string) => void;
  setFollowUp: (personId: string, at: number | null) => void;
  setSelected: (ids: string[]) => void;
  toggleSelected: (id: string) => void;
  setSettings: (s: Partial<Settings>) => void;
  importState: (s: Partial<Pick<State, "profile" | "drafts" | "outreach" | "settings">>) => void;
  resetAll: () => void;
};

function ensure(o: Record<string, Outreach>, personId: string): Outreach {
  return (
    o[personId] ?? { personId, stage: "to-send", outcome: null, sentAt: null, sentTo: null, sentVia: null, followUpAt: null, notes: "", events: [] }
  );
}

function withEvent(o: Outreach, e: OutreachEvent): Outreach {
  return { ...o, events: [...o.events, e].slice(-50) };
}

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      profile: null,
      drafts: {},
      outreach: {},
      selected: [],
      settings: DEFAULT_SETTINGS,

      setProfile: (profile) => set({ profile }),

      saveDraft: (d) =>
        set((s) => {
          const isNew = !s.drafts[d.personId];
          const o = ensure(s.outreach, d.personId);
          return {
            drafts: { ...s.drafts, [d.personId]: d },
            outreach: isNew && !s.outreach[d.personId]
              ? { ...s.outreach, [d.personId]: withEvent(o, { at: d.createdAt, kind: "drafted", text: `Draft written (${d.engine === "rules" ? "rule-based" : d.engine})` }) }
              : s.outreach,
          };
        }),

      patchDraft: (personId, patch) =>
        set((s) => (s.drafts[personId] ? { drafts: { ...s.drafts, [personId]: { ...s.drafts[personId], ...patch } } } : {})),

      removeDraft: (personId) =>
        set((s) => {
          const drafts = { ...s.drafts };
          delete drafts[personId];
          const outreach = { ...s.outreach };
          if (outreach[personId]?.stage === "to-send" && !outreach[personId].sentAt) delete outreach[personId];
          return { drafts, outreach };
        }),

      approve: (personId, at) =>
        set((s) => {
          const d = s.drafts[personId];
          if (!d) return {};
          const o = ensure(s.outreach, personId);
          return {
            drafts: { ...s.drafts, [personId]: { ...d, status: "approved", updatedAt: at } },
            outreach: { ...s.outreach, [personId]: withEvent(o, { at, kind: "approved", text: "Draft approved" }) },
          };
        }),

      markSent: (personId, { at, to, via, link }) =>
        set((s) => {
          const d = s.drafts[personId];
          const o = ensure(s.outreach, personId);
          const followUpAt = at + get().settings.followUpDays * DAY;
          return {
            drafts: d ? { ...s.drafts, [personId]: { ...d, status: "sent", updatedAt: at } } : s.drafts,
            outreach: {
              ...s.outreach,
              [personId]: withEvent(
                { ...o, stage: o.stage === "to-send" ? "sent" : o.stage, sentAt: o.sentAt ?? at, sentTo: to, sentVia: via, followUpAt },
                { at, kind: "sent", text: `Test email (addressed to ${to}) via ${via}`, link },
              ),
            },
          };
        }),

      setStage: (personId, stage, at, outcome = null) =>
        set((s) => {
          const o = ensure(s.outreach, personId);
          const label = { "to-send": "To send", sent: "Sent", replied: "Replied", meeting: "Meeting booked", closed: "Closed" }[stage];
          return {
            outreach: {
              ...s.outreach,
              [personId]: withEvent(
                { ...o, stage, outcome: stage === "closed" ? outcome ?? o.outcome ?? "no-reply" : null, followUpAt: stage === "sent" ? o.followUpAt : null },
                { at, kind: "stage", text: `Moved to ${label}${stage === "closed" && outcome ? ` (${outcome.replace("-", " ")})` : ""}` },
              ),
            },
          };
        }),

      addNote: (personId, text, at) =>
        set((s) => ({ outreach: { ...s.outreach, [personId]: withEvent(ensure(s.outreach, personId), { at, kind: "note", text }) } })),

      setNotes: (personId, notes) => set((s) => ({ outreach: { ...s.outreach, [personId]: { ...ensure(s.outreach, personId), notes } } })),

      setFollowUp: (personId, at) => set((s) => ({ outreach: { ...s.outreach, [personId]: { ...ensure(s.outreach, personId), followUpAt: at } } })),

      setSelected: (selected) => set({ selected }),
      toggleSelected: (id) => set((s) => ({ selected: s.selected.includes(id) ? s.selected.filter((x) => x !== id) : [...s.selected, id] })),

      setSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),

      importState: (incoming) =>
        set((s) => ({
          profile: incoming.profile ?? s.profile,
          drafts: incoming.drafts ?? s.drafts,
          outreach: incoming.outreach ?? s.outreach,
          settings: { ...s.settings, ...(incoming.settings ?? {}) },
        })),

      resetAll: () => set({ profile: null, drafts: {}, outreach: {}, selected: [], settings: DEFAULT_SETTINGS }),
    }),
    {
      name: "overlap-v1",
      version: 1,
      storage: createJSONStorage(() => (typeof window !== "undefined" ? window.localStorage : fallbackStorage)),
      partialize: (s) => ({ profile: s.profile, drafts: s.drafts, outreach: s.outreach, settings: s.settings, selected: s.selected }),
    },
  ),
);
