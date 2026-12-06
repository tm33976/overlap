"use client";

import { Cpu, Download, HardDrive, Laptop, ShieldCheck, Trash2, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { loadWebLLM, runAi, WEBLLM_MODELS, webgpuStatus, webllmReady } from "@/lib/ai/engine";
import { useStore } from "@/lib/store";
import type { AiEngine } from "@/lib/types";
import { toast } from "@/lib/use-data";
import { PageHeader } from "./app-shell";
import { ConfirmDialog } from "./confirm-dialog";
import { Badge, Button, Field, Input, Textarea, cn } from "./ui";

const ENGINES: { id: AiEngine; title: string; body: string; icon: typeof Cpu }[] = [
  { id: "rules", title: "Rules only", body: "Instant, free, works everywhere. Emails are assembled from your facts; no model involved.", icon: ShieldCheck },
  { id: "webllm", title: "On-device model", body: "An open-source model runs in this tab on your GPU (WebGPU). One-time download, then fully offline.", icon: Laptop },
  { id: "ollama", title: "Local Ollama", body: "Use an open-source model served by Ollama on your machine. Only when running the app locally.", icon: HardDrive },
];

export function SettingsView() {
  const settings = useStore((s) => s.settings);
  const setSettings = useStore((s) => s.setSettings);
  const resetAll = useStore((s) => s.resetAll);
  const importState = useStore((s) => s.importState);
  const fileRef = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<{ p: number; text: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [gpu, setGpu] = useState<string | null>(null);
  const [ollamaState, setOllamaState] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const loadModel = async () => {
    const status = await webgpuStatus();
    if (!status.ok) {
      setGpu(status.reason ?? "WebGPU unavailable");
      return;
    }
    setGpu(null);
    setLoading(true);
    try {
      await loadWebLLM(settings.webllmModel, (p, text) => setProgress({ p, text }));
      setSettings({ engine: "webllm" });
      toast("Model loaded. It now runs on this device.", "success");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Model failed to load", "error");
    } finally {
      setLoading(false);
    }
  };

  const testOllama = async () => {
    setOllamaState("Checking…");
    try {
      const out = await runAi("ollama", [{ role: "user", content: "Reply with the single word: ready" }], { webllmModel: settings.webllmModel, ollamaModel: settings.ollamaModel });
      setOllamaState(`Connected: "${out.trim().slice(0, 40)}"`);
      setSettings({ engine: "ollama" });
    } catch (e) {
      setOllamaState(e instanceof Error ? e.message : "Not reachable");
    }
  };

  const exportData = () => {
    const { profile, drafts, outreach, settings: s } = useStore.getState();
    const url = URL.createObjectURL(new Blob([JSON.stringify({ profile, drafts, outreach, settings: s }, null, 2)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "overlap-data.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const importData = async (file: File | undefined) => {
    if (!file) return;
    try {
      importState(JSON.parse(await file.text()));
      toast("Data imported.", "success");
    } catch {
      toast("That file is not an Overlap export.", "error");
    }
  };

  return (
    <div className="min-h-full">
      <PageHeader title="Settings" subtitle="Everything is stored in this browser only" />
      <div className="mx-auto max-w-3xl space-y-6 p-5 md:p-7">
        <section className="card space-y-4 p-5">
          <h2 className="text-sm font-semibold text-ink">Sending</h2>
          <Field label="Test inbox (your own email)" hint="Every send goes here. Founders never receive anything from this app.">
            <Input type="email" value={settings.testInbox} onChange={(e) => setSettings({ testInbox: e.target.value.trim() })} placeholder="you@example.com" />
          </Field>
          <Field label="Signature (optional)" hint="Replaces the default sign-off and links.">
            <Textarea rows={3} value={settings.signature} onChange={(e) => setSettings({ signature: e.target.value })} placeholder={"Thanks,\nAarav\naarav.dev | github.com/aarav"} />
          </Field>
          <Field label="Follow up after (days)">
            <Input type="number" min={1} max={21} value={settings.followUpDays} onChange={(e) => setSettings({ followUpDays: Math.max(1, Math.min(21, Number(e.target.value) || 4)) })} className="w-24" />
          </Field>
        </section>

        <section className="card p-5">
          <h2 className="text-sm font-semibold text-ink">AI engine</h2>
          <p className="mt-1 text-[13px] text-muted">No API keys, no paid models. Pick how drafts get polished and CV gaps get filled.</p>
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            {ENGINES.map(({ id, title, body, icon: Icon }) => (
              <button key={id} onClick={() => (id === "webllm" && !webllmReady(settings.webllmModel) ? void loadModel() : setSettings({ engine: id }))} aria-pressed={settings.engine === id} className={cn("rounded-xl border p-4 text-left transition-colors", settings.engine === id ? "border-brand-400 bg-brand-50/60 ring-2 ring-brand-100" : "border-line hover:border-slate-300")}>
                <Icon className="size-5 text-brand-600" />
                <p className="mt-2 text-sm font-medium text-ink">{title}</p>
                <p className="mt-1 text-xs text-muted">{body}</p>
                {id === "webllm" && loading && <p className="mt-2 text-xs font-medium text-brand-700">Downloading… {progress ? Math.round(progress.p * 100) : 0}%</p>}
                {id === "webllm" && !loading && webllmReady(settings.webllmModel) && <p className="mt-2 text-xs font-medium text-emerald-700">Loaded on this device</p>}
              </button>
            ))}
          </div>

          <div className="mt-5 space-y-3 border-t border-line pt-4">
            <p className="text-[13px] font-medium text-ink">On-device model</p>
            <div className="grid gap-2">
              {WEBLLM_MODELS.map((m) => (
                <label key={m.id} className={cn("flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 text-[13px]", settings.webllmModel === m.id ? "border-brand-300 bg-brand-50/50" : "border-line")}>
                  <input type="radio" name="model" checked={settings.webllmModel === m.id} onChange={() => setSettings({ webllmModel: m.id })} className="accent-brand-600" />
                  <span className="flex-1">
                    <span className="font-medium text-ink">{m.label}</span> <span className="text-muted">· {m.note}</span>
                  </span>
                  <Badge>{m.size}</Badge>
                  <Badge tone="green">{m.license}</Badge>
                </label>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="primary" size="sm" loading={loading} onClick={loadModel} disabled={webllmReady(settings.webllmModel)}>
                {webllmReady(settings.webllmModel) ? "Loaded" : "Download and load"}
              </Button>
              {progress && loading && <span className="text-xs font-medium text-ink tabular-nums">{Math.round(progress.p * 100)}%</span>}
            </div>
            {progress && loading && (
              <div className="min-w-0 space-y-1.5">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full rounded-full bg-brand-500 transition-[width] duration-300" style={{ width: `${Math.round(progress.p * 100)}%` }} />
                </div>
                <p className="line-clamp-2 text-xs break-words text-muted">{progress.text}</p>
              </div>
            )}
            {gpu && <p className="text-xs text-rose-600">{gpu}</p>}
          </div>

          <div className="mt-5 space-y-2 border-t border-line pt-4">
            <p className="text-[13px] font-medium text-ink">Local Ollama</p>
            <div className="flex flex-wrap items-center gap-2">
              <Input value={settings.ollamaModel} onChange={(e) => setSettings({ ollamaModel: e.target.value })} className="w-48" aria-label="Ollama model" />
              <Button size="sm" onClick={testOllama}>
                Test connection
              </Button>
              {ollamaState && <span className="text-xs text-muted">{ollamaState}</span>}
            </div>
            <p className="text-xs text-muted">
              Run <code className="rounded bg-slate-100 px-1">ollama pull {settings.ollamaModel}</code> first. The app talks to Ollama at OLLAMA_URL (default 127.0.0.1:11434).
            </p>
          </div>
        </section>

        <section className="card p-5">
          <h2 className="text-sm font-semibold text-ink">Your data</h2>
          <p className="mt-1 text-[13px] text-muted">Your CV, drafts and pipeline live in this browser&apos;s storage. No account, no server database.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button size="sm" icon={<Download className="size-3.5" />} onClick={exportData}>
              Export
            </Button>
            <Button size="sm" icon={<Upload className="size-3.5" />} onClick={() => fileRef.current?.click()}>
              Import
            </Button>
            <Button
              size="sm"
              variant="danger"
              icon={<Trash2 className="size-3.5" />}
              onClick={() => setConfirmReset(true)}
            >
              Delete everything
            </Button>
            <input ref={fileRef} type="file" accept="application/json" className="sr-only" onChange={(e) => void importData(e.target.files?.[0])} aria-label="Import data" />
          </div>
        </section>

        <ConfirmDialog
          open={confirmReset}
          tone="danger"
          title="Delete everything?"
          confirmLabel="Delete everything"
          secondaryAction={
            <Button size="sm" variant="ghost" icon={<Download className="size-3.5" />} onClick={exportData}>
              Export a backup first
            </Button>
          }
          onCancel={() => setConfirmReset(false)}
          onConfirm={() => {
            resetAll();
            setConfirmReset(false);
            toast("Everything was deleted from this browser.", "success");
          }}
        >
          This removes your profile, drafts and outreach pipeline from this browser. It can&apos;t be undone, and nothing is stored anywhere else.
        </ConfirmDialog>
      </div>
    </div>
  );
}
