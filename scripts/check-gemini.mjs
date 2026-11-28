// Live check: calls Google Gemini through analyzeWithGemini with the key from
// .env.local, then prints the parsed keyword analysis.
// Run: node scripts/check-gemini.mjs
import { readFileSync } from "node:fs";
import { analyzeWithGemini, analyzeLocally } from "../src/lib/resume/gemini.js";

const env = Object.fromEntries(
  readFileSync(new URL("../.env.local", import.meta.url), "utf8")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#") && l.includes("="))
    .map((l) => {
      const i = l.indexOf("=");
      return [l.slice(0, i).trim(), l.slice(i + 1).trim()];
    })
);
const apiKey = env.GEMINI_API_KEY;
if (!apiKey) { console.error("GEMINI_API_KEY not found in .env.local"); process.exit(1); }
console.log("key loaded:", apiKey.slice(0, 8) + "…" + apiKey.slice(-4), "(len " + apiKey.length + ")");

const jobDescription = `Senior Frontend Engineer — NovexaHub client project.
We need a React developer with TypeScript, Next.js, Tailwind CSS and GraphQL experience.
Familiarity with Kubernetes, CI/CD pipelines and AWS is a strong plus.
3+ years of experience, strong communication skills, agile environment.`;

const resumeText = `Jordan Lee
Software Engineer — react, javascript, typescript, node.js, aws
Built single-page React applications with REST APIs. Agile team, 4 years experience.
Skills: react, javascript, typescript, node.js, aws, git, html, css`;

try {
  const result = await analyzeWithGemini({ jobDescription, resumeText, apiKey });
  console.log("\n=== GEMINI RESULT (model:", result.model + ") ===");
  console.log("jdKeywords     :", result.jdKeywords.join(", "));
  console.log("resumeKeywords :", result.resumeKeywords.join(", "));
  console.log("matched        :", result.matchedKeywords.join(", "));
  console.log("missing        :", result.missingKeywords.join(", "));
  console.log("suggestions    :", JSON.stringify(result.suggestions, null, 1));
} catch (error) {
  console.error("\n=== GEMINI FAILED ===\n" + error.message);
  const local = analyzeLocally({ jobDescription, resumeText });
  console.log("\n=== LOCAL FALLBACK ===");
  console.log("jdKeywords :", local.jdKeywords.join(", "));
  console.log("matched    :", local.matchedKeywords.join(", "));
  console.log("missing    :", local.missingKeywords.join(", "));
  process.exit(1);
}
