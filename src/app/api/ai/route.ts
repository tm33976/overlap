// Proxy to a local Ollama server (open-source models on your own machine).
// Only meaningful when the app runs locally; the hosted demo has no Ollama.

export async function POST(request: Request) {
  const base = process.env.OLLAMA_URL ?? (process.env.VERCEL ? "" : "http://127.0.0.1:11434");
  if (!base) {
    return Response.json({ error: "No local model on the hosted demo. Run the app locally with Ollama, or use the on-device (WebGPU) engine." }, { status: 503 });
  }
  let input: { messages?: { role: string; content: string }[]; model?: string; json?: boolean };
  try {
    input = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON." }, { status: 400 });
  }
  const messages = (input.messages ?? []).slice(0, 8).map((m) => ({ role: m.role, content: String(m.content).slice(0, 12000) }));
  const model = String(input.model ?? "phi4-mini").slice(0, 80);
  try {
    const res = await fetch(`${base}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model, messages, stream: false, ...(input.json ? { format: "json" } : {}), options: { temperature: 0.3 } }),
      signal: AbortSignal.timeout(120_000),
    });
    if (!res.ok) {
      const text = await res.text();
      return Response.json({ error: res.status === 404 ? `Model "${model}" is not pulled. Run: ollama pull ${model}` : `Ollama error ${res.status}: ${text.slice(0, 200)}` }, { status: 502 });
    }
    const data = (await res.json()) as { message?: { content?: string } };
    return Response.json({ content: data.message?.content ?? "" });
  } catch {
    return Response.json({ error: `Could not reach Ollama at ${base}. Install it from ollama.com and run: ollama pull ${model}` }, { status: 502 });
  }
}
