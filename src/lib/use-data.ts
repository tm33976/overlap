"use client";

import { use, useMemo, useSyncExternalStore } from "react";
import { create } from "zustand";
import { rankPeople } from "./match";
import { useStore } from "./store";
import type { Company, Database, Match, Person } from "./types";

let dbPromise: Promise<Database> | null = null;

export function loadDb(): Promise<Database> {
  dbPromise ??= fetch("/db.json", { cache: "no-cache" }).then((r) => {
    if (!r.ok) throw new Error(`Could not load the founder database (${r.status}).`);
    return r.json() as Promise<Database>;
  });
  return dbPromise;
}

export function useDb(): Database {
  return use(loadDb());
}

export type Lookup = { people: Map<string, Person>; companies: Map<string, Company> };

export function useLookup(): Lookup {
  const db = useDb();
  return useMemo(() => ({ people: new Map(db.people.map((p) => [p.id, p])), companies: new Map(db.companies.map((c) => [c.id, c])) }), [db]);
}

export function useMatches(): { matches: Match[]; byPerson: Map<string, Match> } {
  const db = useDb();
  const profile = useStore((s) => s.profile);
  return useMemo(() => {
    const matches = profile ? rankPeople(profile, db) : [];
    return { matches, byPerson: new Map(matches.map((m) => [m.personId, m])) };
  }, [db, profile]);
}

// ------------------------------------------------------------ clock

let now = typeof window === "undefined" ? 0 : Date.now();
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | null = null;

function subscribe(cb: () => void) {
  listeners.add(cb);
  if (!timer) {
    now = Date.now();
    timer = setInterval(() => {
      now = Date.now();
      listeners.forEach((l) => l());
    }, 30_000);
  }
  return () => {
    listeners.delete(cb);
    if (!listeners.size && timer) {
      clearInterval(timer);
      timer = null;
    }
  };
}

export function useNow(): number {
  return useSyncExternalStore(subscribe, () => now, () => 0);
}

export function timeAgo(at: number, ref: number): string {
  if (!ref) return "";
  const s = Math.round((ref - at) / 1000);
  const future = s < 0;
  const a = Math.abs(s);
  const unit = a < 60 ? "just now" : a < 3600 ? `${Math.round(a / 60)}m` : a < 86400 ? `${Math.round(a / 3600)}h` : `${Math.round(a / 86400)}d`;
  if (unit === "just now") return unit;
  return future ? `in ${unit}` : `${unit} ago`;
}

export function formatDate(at: number): string {
  return new Date(at).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

// ------------------------------------------------------------ toasts

type Toast = { id: number; text: string; tone: "info" | "success" | "error"; action?: { label: string; href: string } };

export const useToasts = create<{ toasts: Toast[]; push: (t: Omit<Toast, "id">) => void; dismiss: (id: number) => void }>((set) => ({
  toasts: [],
  push: (t) => {
    const id = Math.floor(Math.random() * 1e9);
    set((s) => ({ toasts: [...s.toasts, { ...t, id }].slice(-3) }));
    setTimeout(() => set((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) })), t.action ? 9000 : 4500);
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) })),
}));

export const toast = (text: string, tone: Toast["tone"] = "info", action?: Toast["action"]) => useToasts.getState().push({ text, tone, action });

// ------------------------------------------------------------ hydration

const noop = () => () => {};
export function useHydrated(): boolean {
  return useSyncExternalStore(noop, () => true, () => false);
}
