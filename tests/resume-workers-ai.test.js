// Unit tests for the Workers AI keyword-analysis provider — binding validation,
// model fallback and shared parse/normalize pipeline. Run with npm test
// (no network needed: the AI binding is stubbed).
import test from "node:test";
import assert from "node:assert/strict";
import { analyzeWithWorkersAI, WORKERS_AI_MODELS, WorkersAIError } from "../src/lib/resume/workers-ai.js";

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

const aiOk = (text = GOOD_JSON) => ({ run: async () => ({ response: text }) });

test("analyzeWithWorkersAI returns parsed keywords from the primary model", async () => {
  const calls = [];
  const res = await analyzeWithWorkersAI({
    jobDescription: JD, resumeText: RESUME,
    ai: { run: async (model, opts) => { calls.push(model); assert.ok(Array.isArray(opts.messages)); return { response: GOOD_JSON }; } },
  });
  assert.equal(res.source, "workers_ai");
  assert.equal(res.model, WORKERS_AI_MODELS[0]);
  assert.deepEqual(res.missingKeywords, ["kubernetes", "ci/cd"]);
  assert.deepEqual(calls, [WORKERS_AI_MODELS[0]]);
});

test("analyzeWithWorkersAI handles markdown-fenced and prose-wrapped JSON", async () => {
  const res = await analyzeWithWorkersAI({
    jobDescription: JD, resumeText: RESUME,
    ai: aiOk("Here is the analysis:\n```json\n" + GOOD_JSON + "\n```"),
  });
  assert.deepEqual(res.missingKeywords, ["kubernetes", "ci/cd"]);
});

test("analyzeWithWorkersAI falls back to the next model on failure", async () => {
  const seen = [];
  const res = await analyzeWithWorkersAI({
    jobDescription: JD, resumeText: RESUME,
    ai: { run: async (model) => { seen.push(model); if (model === WORKERS_AI_MODELS[0]) throw new Error("model overloaded"); return { response: GOOD_JSON }; } },
  });
  assert.equal(res.model, WORKERS_AI_MODELS[1]);
  assert.deepEqual(seen, WORKERS_AI_MODELS);
});

test("analyzeWithWorkersAI falls back when a model returns no keywords", async () => {
  const res = await analyzeWithWorkersAI({
    jobDescription: JD, resumeText: RESUME,
    ai: { run: async (model) => ({ response: model === WORKERS_AI_MODELS[0] ? '{"jdKeywords":[]}' : GOOD_JSON }) },
  });
  assert.equal(res.model, WORKERS_AI_MODELS[1]);
});

test("analyzeWithWorkersAI throws WorkersAIError when every model fails", async () => {
  await assert.rejects(
    analyzeWithWorkersAI({ jobDescription: JD, ai: { run: async () => { throw new Error("dead"); } } }),
    (e) => e instanceof WorkersAIError && /all workers ai models failed/.test(e.message),
  );
});

test("analyzeWithWorkersAI rejects a missing binding or empty JD", async () => {
  await assert.rejects(analyzeWithWorkersAI({ jobDescription: JD, ai: null }), WorkersAIError);
  await assert.rejects(analyzeWithWorkersAI({ jobDescription: JD, ai: {} }), WorkersAIError);
  await assert.rejects(analyzeWithWorkersAI({ jobDescription: "  ", ai: aiOk() }), WorkersAIError);
});

test("analyzeWithWorkersAI enriches model output with engine categories", async () => {
  const res = await analyzeWithWorkersAI({ jobDescription: JD, resumeText: RESUME, ai: aiOk() });
  const react = res.keywordDetails.find((d) => d.term === "react");
  assert.ok(react);
  assert.equal(react.category, "technical"); // engine-resolved, not model guess
});
