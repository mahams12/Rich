import test from "node:test";
import assert from "node:assert/strict";

import {
  normalizeResumeUrl,
  autoLinkLabel,
  itemLinks,
  linkLabel,
  applyLinks,
  inferEducationLevel,
  educationLevel,
  formatPercentage,
  educationMeta,
  parseCommaList,
  cleanCommaList,
  sameCommaItems,
  wordDiff,
} from "../src/lib/resume/builder-utils.js";

test("normalizeResumeUrl adds https and validates the host", () => {
  assert.deepEqual(normalizeResumeUrl("github.com/user"), { url: "https://github.com/user", ok: true });
  assert.equal(normalizeResumeUrl("https://x.dev/a").ok, true);
  assert.equal(normalizeResumeUrl("not a url").ok, false);
  assert.equal(normalizeResumeUrl("app").ok, false);
  assert.equal(normalizeResumeUrl("").ok, false);
});

test("autoLinkLabel detects common URL types", () => {
  assert.equal(autoLinkLabel("linkedin.com/in/x"), "LinkedIn Profile");
  assert.equal(autoLinkLabel("github.com/octocat"), "GitHub Profile");
  assert.equal(autoLinkLabel("github.com/org/repo"), "GitHub Repository");
  assert.equal(autoLinkLabel("play.google.com/store/apps/details?id=x"), "Google Play Store");
  assert.equal(autoLinkLabel("apps.apple.com/app/id1"), "App Store");
  assert.equal(autoLinkLabel("figma.com/file/x"), "Figma Design");
  assert.equal(autoLinkLabel("site.vercel.app"), "Live Demo");
  assert.equal(autoLinkLabel("arxiv.org/abs/1"), "Research Paper");
  assert.equal(autoLinkLabel("example.com/case-study-2024"), "Case Study");
  assert.equal(autoLinkLabel("example.com", "Live Project"), "Live Project");
  assert.equal(autoLinkLabel("example.com", "Company Website"), "Company Website");
  assert.equal(autoLinkLabel("not a url", "Certification Link"), "Certification Link");
});

test("itemLinks merges links array with legacy ' | '-joined link strings", () => {
  const multi = itemLinks({ link: "https://a.dev | https://b.dev" });
  assert.deepEqual(multi, [{ url: "https://a.dev", label: "" }, { url: "https://b.dev", label: "" }]);
  const labeled = itemLinks({ links: [{ url: "x.dev", label: "Demo" }], link: "x.dev" });
  assert.deepEqual(labeled, [{ url: "x.dev", label: "Demo" }]);
  assert.equal(itemLinks({}).length, 0);
});

test("applyLinks keeps the legacy link mirror in sync", () => {
  const next = applyLinks({ name: "P" }, [{ url: "a.dev", label: "Live" }, { url: "b.dev" }]);
  assert.equal(next.link, "a.dev | b.dev");
  assert.equal(next.links.length, 2);
  assert.equal(linkLabel(next.links[0], "Live Project"), "Live");
  assert.equal(linkLabel(next.links[1], "Live Project"), "Live Project"); // unrecognized host → context fallback
});

test("education level inference + meta line", () => {
  assert.equal(inferEducationLevel({ degree: "BSc Computer Science", school: "Westlake University" }), "university");
  assert.equal(inferEducationLevel({ degree: "Intermediate", school: "Concordia Colleges" }), "school");
  assert.equal(educationLevel({ level: "school", degree: "BS CS" }), "school"); // explicit wins
  assert.deepEqual(educationMeta({ degree: "BS CS", gpa: "3.45", gpaScale: "4.0" }), ["GPA 3.45/4.0"]);
  assert.deepEqual(educationMeta({ level: "school", marks: "850", totalMarks: "1100", grade: "A" }), ["Marks 850/1100 · 77.3%", "Grade A"]);
  assert.deepEqual(educationMeta({ degree: "BS CS" }), []);
});

test("formatPercentage computes and guards", () => {
  assert.equal(formatPercentage("850", "1100"), "77.3%");
  assert.equal(formatPercentage("4", "4"), "100%");
  assert.equal(formatPercentage("", "1100"), "");
  assert.equal(formatPercentage("850", "0"), "");
  assert.equal(formatPercentage("abc", "1100"), "");
});

test("comma list parsing keeps typing state, cleaning stores entries", () => {
  assert.deepEqual(parseCommaList("English,Urdu, Punjabi"), ["English", "Urdu", "Punjabi"]);
  assert.deepEqual(parseCommaList("English,"), ["English", ""]);
  assert.deepEqual(cleanCommaList(["English", "", "Urdu"]), ["English", "Urdu"]);
  assert.equal(sameCommaItems(["English", ""], ["English"]), true);
  assert.equal(sameCommaItems(["English"], ["Urdu"]), false);
});

test("wordDiff highlights only changed words", () => {
  const { before, after } = wordDiff("Helped build web apps", "Contributed to build web apps.");
  const del = before.filter((s) => s.changed).map((s) => s.text).join("");
  const add = after.filter((s) => s.changed).map((s) => s.text).join("");
  assert.ok(del.includes("Helped")); // weak verb flagged
  assert.ok(add.includes("Contributed") && add.includes("to ")); // strong opener flagged
  assert.ok(!before.filter((s) => !s.changed).map((s) => s.text).join("").includes("Contributed"));
  // unchanged content is never flagged
  const same = wordDiff("Same text", "Same text");
  assert.equal(same.before.every((s) => !s.changed), true);
  assert.equal(same.after.every((s) => !s.changed), true);
});
