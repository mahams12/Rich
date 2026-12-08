// Unit tests for the Gemini keyword-analysis helper — prompt building,
// tolerant JSON extraction, model fallback chain and the local fallback.
// Run with npm test (no network needed: fetch is stubbed).
import test from "node:test";
import assert from "node:assert/strict";
import {
  analyzeLocally,
  analyzeWithGemini,
  extractJson,
  GEMINI_MODELS,
  GeminiError,
  normalizeKeywordResult,
} from "../src/lib/resume/gemini.js";

const JD = "We are hiring a React developer with TypeScript, Node.js and AWS experience. Kubernetes and CI/CD are a plus.";
const RESUME = "Jordan Lee\nSoftware Engineer\nreact javascript typescript node.js aws agile";
const GOOD_JSON = JSON.stringify({
  jdKeywords: ["react", "typescript", "node.js", "aws", "kubernetes", "ci/cd"],
  resumeKeywords: ["react", "javascript", "typescript", "node.js", "aws"],
  matchedKeywords: ["react", "typescript", "node.js", "aws"],
  missingKeywords: ["kubernetes", "ci/cd"],
  suggestions: [
    { term: "kubernetes", action: "add", reason: "listed as a plus" },
    { term: "ci/cd", action: "add", reason: "listed as a plus" },
  ],
});

function geminiOk(text = GOOD_JSON) {
  return async () => ({
    ok: true,
    json: async () => ({ candidates: [{ content: { parts: [{ text }] } }] }),
    text: async () => "",
  });
}

test("extractJson parses plain, fenced and prose-wrapped JSON", () => {
  assert.equal(extractJson('{"a":1}').a, 1);
  assert.equal(extractJson("```json\n{\"a\":2}\n```").a, 2);
  assert.equal(extractJson("Here is the result:\n{\"a\":3}\nDone.").a, 3);
  assert.throws(() => extractJson("no json here"), /no JSON object/);
  assert.throws(() => extractJson(""), /empty response/);
});

test("normalizeKeywordResult cleans, dedupes and caps lists", () => {
  const out = normalizeKeywordResult({
    jdKeywords: ["React", "react ", "  TypeScript ", "x", "", ...Array.from({ length: 60 }, (_, i) => "skill" + i)],
    missingKeywords: ["Kubernetes"],
    suggestions: [{ term: "Kubernetes", reason: "required" }, { term: "" }, "junk"],
  });
  assert.deepEqual(out.jdKeywords.slice(0, 2), ["react", "typescript"]);
  assert.equal(out.jdKeywords.length, 40); // dedupe + 40 cap honoured
  assert.deepEqual(out.missingKeywords, ["kubernetes"]);
  assert.equal(out.suggestions.length, 1);
  assert.equal(out.suggestions[0].term, "kubernetes");
});

test("analyzeWithGemini returns parsed keywords from the first healthy model", async () => {
  const calls = [];
  const res = await analyzeWithGemini({
    jobDescription: JD, resumeText: RESUME, apiKey: "k",
    fetchImpl: async (url, opts) => { calls.push(url); return geminiOk()(url, opts); },
  });
  assert.equal(res.source, "gemini");
  // The whole pool races; identical instant mocks settle in creation order.
  assert.equal(res.model, GEMINI_MODELS[0]);
  assert.deepEqual(res.missingKeywords, ["kubernetes", "ci/cd"]);
  assert.equal(calls.length, GEMINI_MODELS.length);
  assert.ok(calls[0].includes(GEMINI_MODELS[0]));
});

test("analyzeWithGemini a 429/5xx model loses the race to a healthy one", async () => {
  const seen = [];
  const res = await analyzeWithGemini({
    jobDescription: JD, resumeText: RESUME, apiKey: "k",
    fetchImpl: async (url) => {
      const model = url.split("/models/")[1].split(":")[0];
      seen.push(model);
      if (model === GEMINI_MODELS[0]) return { ok: false, status: 429, text: async () => "rate limited" };
      return geminiOk()(url);
    },
  });
  assert.equal(res.model, GEMINI_MODELS[1]);
  assert.deepEqual(seen, GEMINI_MODELS); // every pool member is tried in parallel
});

test("analyzeWithGemini rejects when every model hits a fatal auth error", async () => {
  const seen = [];
  await assert.rejects(
    analyzeWithGemini({
      jobDescription: JD, apiKey: "bad",
      fetchImpl: async (url) => { seen.push(url); return { ok: false, status: 403, text: async () => "API key invalid" }; },
    }),
    (e) => e instanceof GeminiError,
  );
  assert.equal(seen.length, GEMINI_MODELS.length);
});

test("analyzeWithGemini throws after every model fails", async () => {
  await assert.rejects(
    analyzeWithGemini({
      jobDescription: JD, apiKey: "k",
      fetchImpl: async () => { throw new Error("network down"); },
    }),
    /all gemini models failed/,
  );
});

test("analyzeWithGemini rejects empty JD and missing key", async () => {
  await assert.rejects(analyzeWithGemini({ jobDescription: "", apiKey: "k" }), /empty/);
  await assert.rejects(analyzeWithGemini({ jobDescription: JD }), /GEMINI_API_KEY/);
});

test("analyzeWithGemini treats a no-keyword model reply as failure and another model wins", async () => {
  const seen = [];
  const res = await analyzeWithGemini({
    jobDescription: JD, apiKey: "k",
    fetchImpl: async (url) => {
      const model = url.split("/models/")[1].split(":")[0];
      seen.push(model);
      if (model === GEMINI_MODELS[0]) return geminiOk('{"jdKeywords":[],"missingKeywords":[]}')(url);
      return geminiOk()(url);
    },
  });
  assert.equal(res.model, GEMINI_MODELS[1]);
  assert.equal(seen.length, GEMINI_MODELS.length);
});

test("analyzeLocally matches and misses against resume text", () => {
  const res = analyzeLocally({ jobDescription: "react developer typescript aws", resumeText: RESUME });
  assert.equal(res.source, "local");
  assert.ok(res.matchedKeywords.includes("react"));
  assert.ok(res.jdKeywords.length > 0);
  assert.ok(!res.matchedKeywords.includes("kubernetes"));
});
