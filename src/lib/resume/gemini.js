// Gemini keyword analysis for Resume Studio — plain JS so the logic is
// unit-testable in Node without the browser or the Next.js runtime.
import { analyzeJobDescription, analyzeKeywords, resolveEngineTerm } from "./keywords.js";

const GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta/models";
// Free-tier friendly chain: if the primary model is rate-limited or
// unavailable, the next one is tried before giving up. The *-latest aliases
// track whatever model Google currently serves, so they make a good last
// resort when fixed versions are retired.
export const GEMINI_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-flash-lite-latest",
  "gemini-3-flash-preview",
  "gemini-3.8-flash",
];

const REQUEST_TIMEOUT_MS = 15000;
const MAX_KEYWORDS = 40;

export class GeminiError extends Error {
  constructor(message, { status = 0, fatal = false } = {}) {
    super(message);
    this.name = "GeminiError";
    this.status = status;
    this.fatal = fatal;
  }
}

export function buildKeywordPrompt(jobDescription, resumeText) {
  return [
    "You are a resume keyword analyst.",
    "Extract the skills, tools, technologies, qualifications and role-specific terms from the job description,",
    "then compare them with the candidate resume text.",
    "Return ONLY a JSON object with exactly this shape:",
    "{",
    '  "jdKeywords": ["term", ...],          // up to 30 terms required or strongly implied by the job description, most important first',
    '  "keywordDetails": [                   // one entry per jdKeywords term, same order',
    '    {"term": "kubernetes", "category": "technical", "priority": "critical"}',
    "  ],",
    '  "resumeKeywords": ["term", ...],      // up to 30 skill/tool terms actually present in the resume',
    '  "matchedKeywords": ["term", ...],     // JD terms already covered by the resume (synonyms count, e.g. "react" covers "react.js")',
    '  "missingKeywords": ["term", ...],     // JD terms NOT covered by the resume',
    '  "suggestions": [                      // one entry per missing term',
    '    {"term": "kubernetes", "action": "add", "reason": "required by the job description", "category": "technical", "priority": "critical"}',
    "  ]",
    "}",
    "Rules:",
    "- Lowercase single terms or short phrases (max 4 words). No duplicates.",
    '- "category" is one of: "technical" (languages, frameworks, tools, platforms), "competency" (engineering practices and domains like "system design"), "soft" (professional skills like "communication").',
    '- "priority" is one of: "critical" (explicitly required / must-have), "high" (in the requirements or qualifications), "medium" (mentioned in the role body), "nice" (nice-to-have, preferred, bonus).',
    "- Keep meaningful multi-word technical phrases whole — e.g. \"system design\", \"real-time streaming\", \"machine lifecycle management\" — do not split them into single words.",
    "- Only include a missing term if the resume genuinely lacks coverage of it.",
    "- Never invent experience; suggestions describe what the JD asks for, not what the candidate has.",
    "",
    "JOB DESCRIPTION:",
    jobDescription,
    "",
    "RESUME:",
    resumeText || "(not provided)",
  ].join("\n");
}

// Tolerant JSON extraction: handles markdown fences and surrounding prose.
export function extractJson(text) {
  if (!text || typeof text !== "string") throw new Error("empty response");
  let s = text.trim();
  const fenced = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) s = fenced[1].trim();
  const start = s.indexOf("{");
  const end = s.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) throw new Error("no JSON object in response");
  return JSON.parse(s.slice(start, end + 1));
}

function cleanTerm(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[`*_~]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

const VALID_CATEGORIES = new Set(["technical", "competency", "soft"]);
const VALID_PRIORITIES = new Set(["critical", "high", "medium", "nice"]);

export function normalizeKeywordResult(raw) {
  const list = (value) => {
    if (!Array.isArray(value)) return [];
    return [...new Set(value.map(cleanTerm).filter((t) => t.length > 1 && t.length <= 60))].slice(0, MAX_KEYWORDS);
  };
  const suggestions = Array.isArray(raw.suggestions) ? raw.suggestions : [];
  const detail = (d) => {
    if (!d || typeof d !== "object") return null;
    const term = cleanTerm(d.term || d.keyword);
    if (term.length < 2) return null;
    return {
      term,
      category: VALID_CATEGORIES.has(d.category) ? d.category : null,
      priority: VALID_PRIORITIES.has(d.priority) ? d.priority : null,
    };
  };
  const keywordDetails = (Array.isArray(raw.keywordDetails || raw.keyword_details) ? (raw.keywordDetails || raw.keyword_details) : [])
    .map(detail)
    .filter(Boolean)
    .slice(0, MAX_KEYWORDS);
  return {
    jdKeywords: list(raw.jdKeywords || raw.jd_keywords || raw.keywords),
    keywordDetails,
    resumeKeywords: list(raw.resumeKeywords || raw.resume_keywords),
    matchedKeywords: list(raw.matchedKeywords || raw.matched || raw.matched_keywords),
    missingKeywords: list(raw.missingKeywords || raw.missing || raw.missing_keywords),
    suggestions: suggestions
      .map((s) => ({
        term: cleanTerm(s && (s.term || s.keyword)),
        action: cleanTerm(s && s.action) || "add",
        reason: String((s && (s.reason || s.note)) || "").slice(0, 200),
        category: VALID_CATEGORIES.has(s && s.category) ? s.category : null,
        priority: VALID_PRIORITIES.has(s && s.priority) ? s.priority : null,
      }))
      .filter((s) => s.term.length > 1)
      .slice(0, MAX_KEYWORDS),
  };
}

// The model is good at finding terms but unreliable at rating them — its
// priorities are often flat. Re-run the deterministic local engine over the
// same JD and prefer its section-aware category/priority whenever it knows
// the term; the model's own metadata is kept as the fallback.
export function enrichKeywordDetails(parsed, jobDescription) {
  let localEntries = [];
  try {
    localEntries = analyzeJobDescription(jobDescription);
  } catch { /* local engine failure never blocks a Gemini result */ }
  const pick = (term, fallback) => {
    const hit = resolveEngineTerm(term, localEntries);
    return {
      category: hit?.category || fallback?.category || null,
      priority: hit?.priority || fallback?.priority || null,
    };
  };
  const byTerm = new Map((parsed.keywordDetails || []).map((d) => [d.term, d]));
  return {
    keywordDetails: parsed.jdKeywords.map((term) => ({ term, ...pick(term, byTerm.get(term)) })),
    suggestions: parsed.suggestions.map((s) => ({ ...s, ...pick(s.term, s) })),
  };
}

async function callGemini(model, body, apiKey, fetchImpl) {
  const res = await fetchImpl(`${GEMINI_BASE}/${model}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (res.ok) return res.json();
  const detail = await res.text().catch(() => "");
  const status = res.status;
  // Auth / bad-key failures are fatal — no point trying other models.
  const fatal = status === 400 || status === 401 || status === 403;
  throw new GeminiError(`gemini ${model} failed (${status}): ${detail.slice(0, 160)}`, { status, fatal });
}

// Runs the model pool. Throws GeminiError if every model fails.
export async function analyzeWithGemini({ jobDescription, resumeText = "", apiKey, fetchImpl = fetch }) {
  if (!apiKey) throw new GeminiError("GEMINI_API_KEY is not configured", { fatal: true });
  if (!jobDescription || !String(jobDescription).trim()) throw new GeminiError("job description is empty", { fatal: true });
  const post = fetchImpl;
  const body = {
    contents: [{ parts: [{ text: buildKeywordPrompt(String(jobDescription).slice(0, 30000), String(resumeText).slice(0, 30000)) }] }],
    generationConfig: { responseMimeType: "application/json", temperature: 0.2, maxOutputTokens: 2048 },
  };
  // Race the whole pool — model versions have separate capacity pools, so
  // during a partial outage the first healthy model wins instead of burning
  // a full timeout per dead model in a serial chain.
  const errors = [];
  const attempt = (model) =>
    callGemini(model, body, apiKey, post)
      .then((payload) => {
        const text = payload?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";
        const parsed = normalizeKeywordResult(extractJson(text));
        if (!parsed.jdKeywords.length) throw new GeminiError(`gemini ${model} returned no keywords`);
        return { ...parsed, ...enrichKeywordDetails(parsed, String(jobDescription)), source: "gemini", model };
      })
      .catch((error) => { errors.push(error.message || String(error)); throw error; });
  try {
    return await Promise.any(GEMINI_MODELS.map(attempt));
  } catch {
    throw new GeminiError("all gemini models failed: " + errors.join(" | "));
  }
}

// Deterministic local analysis — same result shape, no network. Powered by
// the lexicon/phrase engine so Gemini and local results stay consistent.
export function analyzeLocally({ jobDescription, resumeText = "" }) {
  return { ...analyzeKeywords({ jobDescription, resumeText }), source: "local", model: null };
}
