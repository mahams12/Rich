// Full-pipeline audit on image PDFs: PNG → macOS Vision OCR (positions) →
// pdfPageToLines → parseTextIntoResume. Same code path the browser uses —
// OCR observations emulate pdf.js TextItems ({str, transform, width}).
import { pdfPageToLines, parseTextIntoResume } from "../src/lib/resume/parser.js";
import { execFileSync } from "child_process";
import { writeFileSync, readFileSync, mkdirSync, readdirSync, existsSync } from "fs";

const DIR = "/tmp/resume-audit";
const IMG = DIR + "/img";
const OUT = DIR + "/out";
mkdirSync(OUT, { recursive: true });

const only = process.argv[2] ? process.argv[2].split(",") : null;
const files = readdirSync(IMG).filter((f) => f.endsWith(".png") && (!only || only.includes(f.replace(/\.png$/, "")))).sort();
const summary = {};

for (const file of files) {
  const name = file.replace(/\.png$/, "");
  try {
    // Cache the Vision observations — parser iterations should not re-run OCR.
    let obs;
    const cachePath = `${OUT}/${name}.obs.json`;
    if (existsSync(cachePath)) {
      obs = JSON.parse(readFileSync(cachePath, "utf8"));
    } else {
      const raw = execFileSync("swift", [new URL("./ocr.swift", import.meta.url).pathname, IMG + "/" + file], { maxBuffer: 64 * 1024 * 1024, timeout: 300000 });
      obs = JSON.parse(raw.toString());
      writeFileSync(cachePath, JSON.stringify(obs));
    }
    // Emulate pdf.js TextItems: transform [fontH, skew, skew, fontH, x, y], width, height
    const items = obs.map((o) => ({
      str: o.text,
      transform: [o.h, 0, 0, o.h, o.x, o.y],
      width: o.w,
      height: o.h,
    }));
    const { lines, columnDetected } = pdfPageToLines(items, [], 1000);
    const text = lines.join("\n");
    const { resume, report } = parseTextIntoResume(text);
    writeFileSync(`${OUT}/${name}.text.txt`, text);
    writeFileSync(`${OUT}/${name}.json`, JSON.stringify({ resume, report, columns: columnDetected }, null, 2));
    summary[name] = {
      obs: obs.length, columns: columnDetected,
      name: resume.profile.fullName, headline: resume.profile.headline,
      email: resume.profile.email, phone: resume.profile.phone,
      location: resume.profile.location, website: resume.profile.website,
      linkedin: resume.profile.linkedin, github: resume.profile.github,
      summaryLen: (resume.profile.summary || "").length,
      exp: resume.experience.length, edu: resume.education.length,
      proj: resume.projects.length, skills: resume.skills.length,
      certs: resume.certificates.length, langs: resume.languages.length,
      interests: resume.interests.length, ach: resume.achievements.length,
    };
  } catch (e) {
    summary[name] = { error: String(e).slice(0, 300) };
  }
}
writeFileSync(`${OUT}/summary.json`, JSON.stringify(summary, null, 2));
for (const [k, v] of Object.entries(summary)) {
  console.log(k, v.error ? "ERR " + v.error : `| ${v.name || "—"} | ${v.headline || "—"} | ${v.email || "—"} | ${v.phone || "—"} | loc:${v.location || "—"} | exp:${v.exp} edu:${v.edu} proj:${v.proj} sk:${v.skills} cert:${v.certs} lang:${v.langs} int:${v.interests} ach:${v.ach} col:${v.columns}`);
}
