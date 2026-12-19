import { NextResponse } from "next/server";
import { analyzeLocally, analyzeWithGemini } from "@/lib/resume/gemini";
import { analyzeWithWorkersAI } from "@/lib/resume/workers-ai";

const MAX_FIELD = 30000;

type WorkersAiBinding = { run(model: string, options: unknown): Promise<unknown> };

// The AI binding only exists in the Workers runtime — in plain `next dev`
// or tests the import resolves but the context may be unavailable.
async function getWorkersAi(): Promise<WorkersAiBinding | null> {
  try {
    const mod = await import("@opennextjs/cloudflare");
    const ctx = await mod.getCloudflareContext({ async: true });
    const ai = (ctx.env as Record<string, unknown>)?.AI as WorkersAiBinding | undefined;
    return ai && typeof ai.run === "function" ? ai : null;
  } catch {
    return null;
  }
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { jobDescription?: unknown; resumeText?: unknown };
    const jobDescription = typeof body.jobDescription === "string" ? body.jobDescription.slice(0, MAX_FIELD) : "";
    const resumeText = typeof body.resumeText === "string" ? body.resumeText.slice(0, MAX_FIELD) : "";
    if (jobDescription.trim().length < 30) {
      return NextResponse.json({ ok: false, error: "Job description is too short to analyse." }, { status: 400 });
    }

    let providerConfigured = false;
    const apiKey = process.env.GEMINI_API_KEY;
    if (apiKey) {
      providerConfigured = true;
      try {
        const result = await analyzeWithGemini({ jobDescription, resumeText, apiKey });
        return NextResponse.json({ ok: true, ...result });
      } catch (error) {
        // Gemini failed (rate limit, outage, bad response) — fall through to
        // Workers AI, which runs on separate infrastructure.
        console.warn("[keywords] Gemini unavailable, trying Workers AI:", error instanceof Error ? error.message : error);
      }
    }

    const ai = await getWorkersAi();
    if (ai) {
      providerConfigured = true;
      try {
        const result = await analyzeWithWorkersAI({ jobDescription, resumeText, ai });
        return NextResponse.json({ ok: true, ...result });
      } catch (error) {
        console.warn("[keywords] Workers AI unavailable, using local analysis:", error instanceof Error ? error.message : error);
      }
    }

    const result = analyzeLocally({ jobDescription, resumeText });
    return NextResponse.json({
      ok: true,
      ...result,
      note: providerConfigured ? "ai_unavailable" : "ai_not_configured",
    });
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request body." }, { status: 400 });
  }
}
