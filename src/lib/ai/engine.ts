"use client";

import type { MLCEngineInterface } from "@mlc-ai/web-llm";
import type { AiEngine } from "../types";
import type { ChatMessage } from "./prompts";

// Permissively licensed models only, so "open source" holds.
export const WEBLLM_MODELS = [
  { id: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC", label: "Qwen2.5 1.5B Instruct", size: "≈1.6 GB", license: "Apache-2.0", note: "Balanced (recommended)" },
  { id: "Qwen2.5-0.5B-Instruct-q4f16_1-MLC", label: "Qwen2.5 0.5B Instruct", size: "≈0.9 GB", license: "Apache-2.0", note: "Fastest, rougher writing" },
  { id: "Phi-4-mini-instruct-q4f16_1-MLC", label: "Phi-4 mini Instruct", size: "≈3.4 GB", license: "MIT", note: "Best writing, needs a strong GPU" },
] as const;

export const DEFAULT_WEBLLM_MODEL = WEBLLM_MODELS[0].id;

let engine: MLCEngineInterface | null = null;
let engineModel: string | null = null;
let loading: Promise<MLCEngineInterface> | null = null;

export async function webgpuStatus(): Promise<{ ok: boolean; reason?: string }> {
  if (typeof navigator === "undefined" || !("gpu" in navigator)) return { ok: false, reason: "This browser has no WebGPU. Use a recent Chrome or Edge on desktop." };
  try {
    const gpu = (navigator as Navigator & { gpu: { requestAdapter: () => Promise<unknown> } }).gpu;
    const adapter = await gpu.requestAdapter();
    return adapter ? { ok: true } : { ok: false, reason: "WebGPU is present but no GPU adapter is available." };
  } catch (e) {
    return { ok: false, reason: e instanceof Error ? e.message : "WebGPU check failed." };
  }
}

export function webllmReady(model: string): boolean {
  return engine !== null && engineModel === model;
}

export async function loadWebLLM(model: string, onProgress: (p: number, text: string) => void): Promise<void> {
  if (engine && engineModel === model) return;
  if (!loading) {
    loading = (async () => {
      const webllm = await import("@mlc-ai/web-llm");
      if (engine) await engine.unload();
      const e = await webllm.CreateMLCEngine(model, { initProgressCallback: (r) => onProgress(r.progress, r.text) });
      engine = e;
      engineModel = model;
      return e;
    })().finally(() => {
      loading = null;
    });
  }
  await loading;
}

export async function runAi(
  kind: AiEngine,
  messages: ChatMessage[],
  opts: { webllmModel: string; ollamaModel: string; json?: boolean },
): Promise<string> {
  if (kind === "webllm") {
    if (!engine || engineModel !== opts.webllmModel) throw new Error("Load the on-device model first (Settings, AI engine).");
    const res = await engine.chat.completions.create({
      messages,
      temperature: 0.3,
      max_tokens: 600,
      ...(opts.json ? { response_format: { type: "json_object" as const } } : {}),
    });
    return res.choices[0]?.message?.content ?? "";
  }
  if (kind === "ollama") {
    const res = await fetch("/api/ai", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages, model: opts.ollamaModel, json: opts.json }),
    });
    const data = (await res.json()) as { content?: string; error?: string };
    if (!res.ok) throw new Error(data.error ?? `Local model error (${res.status})`);
    return data.content ?? "";
  }
  throw new Error("Rule-based mode does not use a model.");
}
