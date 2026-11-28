// Audit harness — runs the REAL import pipeline (pdf.js → pdfPageToLines →
// parseTextIntoResume) on each PDF in /tmp/resume-audit and dumps:
//   out/<name>.text.txt   — the exact line stream the parser consumed
//   out/<name>.json       — the extracted resume + report
//   out/summary.json      — per-CV detected-field overview
import { pdfPageToLines, parseTextIntoResume } from "../src/lib/resume/parser.js";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const pdfjs = require("pdfjs-dist/legacy/build/pdf.js");
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from "fs";

const DIR = "/tmp/resume-audit";
const OUT = "/tmp/resume-audit/out";
mkdirSync(OUT, { recursive: true });

const files = readdirSync(DIR).filter((f) => f.endsWith(".pdf")).sort();
const summary = {};

for (const file of files) {
  const name = file.replace(/\.pdf$/, "");
  try {
    const data = new Uint8Array(readFileSync(DIR + "/" + file));
    const doc = await pdfjs.getDocument({ data }).promise;
    const pages = [];
    let columns = false;
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p);
      const viewport = page.getViewport({ scale: 1 });
      const content = await page.getTextContent();
      let annotations = [];
      try { annotations = await page.getAnnotations({ intent: "display" }); } catch {}
      const { lines, columnDetected } = pdfPageToLines(content.items, annotations, viewport.width);
      if (columnDetected) columns = true;
      pages.push(lines.join("\n"));
    }
    const text = pages.join("\n\n");
    const { resume, report } = parseTextIntoResume(text);
    writeFileSync(`${OUT}/${name}.text.txt`, text);
    writeFileSync(`${OUT}/${name}.json`, JSON.stringify({ resume, report, columns, pages: doc.numPages }, null, 2));
    summary[name] = {
      pages: doc.numPages, columns,
      chars: text.length,
      name: resume.profile.fullName || "—",
      headline: resume.profile.headline || "—",
      email: resume.profile.email || "—",
      phone: resume.profile.phone || "—",
      location: resume.profile.location || "—",
      website: resume.profile.website || "—",
      linkedin: resume.profile.linkedin || "—",
      github: resume.profile.github || "—",
      summary: resume.profile.summary ? resume.profile.summary.slice(0, 60) + "…" : "—",
      exp: resume.experience.length,
      edu: resume.education.length,
      proj: resume.projects.length,
      skills: resume.skills.length,
      certs: resume.certificates.length,
      langs: resume.languages.length,
      interests: resume.interests.length,
      ach: resume.achievements.length,
      warnings: report.warnings.length,
    };
  } catch (e) {
    summary[name] = { error: String(e).slice(0, 200) };
  }
}
writeFileSync(`${OUT}/summary.json`, JSON.stringify(summary, null, 2));
for (const [k, v] of Object.entries(summary)) console.log(k, "→", v.error ? "ERROR " + v.error : `exp:${v.exp} edu:${v.edu} proj:${v.proj} skills:${v.skills} | ${v.name} | ${v.email}`);
console.log("\nDone →", OUT);
