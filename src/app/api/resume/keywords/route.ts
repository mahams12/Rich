import { NextResponse } from "next/server";
import { analyzeLocally, analyzeWithGemini } from "@/lib/resume/gemini";

const MAX_FIELD = 30000;

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { jobDescription?: unknown; resumeText?: unknown };
    const jobDescription = typeof body.jobDescription === "string" ? body.jobDescription.slice(0, MAX_FIELD) : "";
    const resumeText = typeof body.resumeText === "string" ? body.resumeText.slice(0, MAX_FIELD) : "";
    if (jobDescription.trim().length < 30) {
      return NextResponse.json({ ok: false, error: "Job description is too short to analyse." }, { status: 400 });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (apiKey) {
      try {
        const result = await analyzeWithGemini({ jobDescription, resumeText, apiKey });
        return NextResponse.json({ ok: true, ...result });
      } catch (error) {
        // Gemini failed (rate limit, outage, bad response) — fall through to
        // the deterministic local analyser so the feature keeps working.
        console.warn("[keywords] Gemini unavailable, using local analysis:", error instanceof Error ? error.message : error);
      }
    }

    const result = analyzeLocally({ jobDescription, resumeText });
    return NextResponse.json({
      ok: true,
      ...result,
      note: apiKey ? "gemini_unavailable" : "gemini_key_not_configured",
    });
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request body." }, { status: 400 });
  }
}
