// Cloudflare Workers AI keyword analysis — runs on Cloudflare's own GPUs via
// the `AI` binding, so a Google outage cannot take the feature down. Plain JS
// so it is unit-testable in Node with a mocked binding.
import { buildKeywordPrompt, extractJson, normalizeKeywordResult, enrichKeywordDetails } from "./gemini.js";

// Serial fallback — unlike Gemini's flaky free tier these are stable, so a
// serial chain avoids burning neurons on a parallel race. 70b for quality,
// 8b as the cheap fallback.
export const WORKERS_AI_MODELS = [
  "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
  "@cf/meta/llama-3.1-8b-instruct",
];

const REQUEST_TIMEOUT_MS = 20000;

export class WorkersAIError extends Error {
  constructor(message) {
    super(message);
    this.name = "WorkersAIError";
  }
}

function withTimeout(promise, label) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new WorkersAIError(`workers ai ${label} timed out`)), REQUEST_TIMEOUT_MS)),
  ]);
}

export async function analyzeWithWorkersAI({ jobDescription, resumeText = "", ai }) {
  if (!ai || typeof ai.run !== "function") throw new WorkersAIError("Workers AI binding is not configured");
  if (!jobDescription || !String(jobDescription).trim()) throw new WorkersAIError("job description is empty");
  const messages = [{
    role: "user",
    content: buildKeywordPrompt(String(jobDescription).slice(0, 30000), String(resumeText).slice(0, 30000)),
  }];
  const errors = [];
  for (const model of WORKERS_AI_MODELS) {
    try {
      const out = await withTimeout(ai.run(model, { messages, max_tokens: 2048, temperature: 0.2 }), model);
      const text = typeof out === "string" ? out : out?.response || "";
      const parsed = normalizeKeywordResult(extractJson(text));
      if (!parsed.jdKeywords.length) throw new WorkersAIError(`workers ai ${model} returned no keywords`);
      return { ...parsed, ...enrichKeywordDetails(parsed, String(jobDescription)), source: "workers_ai", model };
    } catch (error) {
      errors.push(error instanceof Error ? error.message : String(error));
    }
  }
  throw new WorkersAIError("all workers ai models failed: " + errors.join(" | "));
}
