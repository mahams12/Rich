// Unit tests for the writer-first resume optimizer — section-scoped
// extraction, truthful writing improvements, skill-gap honesty, application.
// No keyword injection: JD terms are never appended to sentences; the only
// place a term may be added is the Skills list, and only with direct evidence.
import test from "node:test";
import assert from "node:assert/strict";
import { analyzeJobDescription, extractResumeKeywords } from "../src/lib/resume/keywords.js";
import { applyOptimizationPlan, applyGapPlacements, buildOptimizationPlan, gapClauseFor, resolveJdEntries, weaveTermsIntoDetails } from "../src/lib/resume/optimize.js";

// Resume modelled on the real imported CV — full-stack Flutter/web profile.
const RESUME = {
  profile: {
    headline: "Full Stack Software Engineer",
    summary: "Software engineer focused on building thoughtful digital products and reliable web applications.",
  },
  experience: [
    {
      role: "Full Stack Developer",
      company: "SafeApp Technologies",
      details: "Worked on the PostFlow admin panel.\nBuilt real-time messaging features.\nImproved dashboard load times.",
    },
    {
      role: "Software Engineering Intern",
      company: "Pangea Global Enterprises",
      details: "Built features in React and Python.\nImproved API response times.",
    },
  ],
  projects: [
    { name: "PostFlow", role: "", link: "postflow.novexahub.live", details: "Publish once to Instagram using Next.js, Node.js, PostgreSQL and Redis." },
  ],
  education: [{ degree: "FSc", school: "Govt College", details: "" }],
  skills: ["React", "Next.js", "Node.js", "PostgreSQL", "Redis", "Git", "GitHub Actions", "REST APIs"],
  languages: ["English — Native"],
};

const JD = `Full Stack Developer

Requirements:
- Strong proficiency in React, Node.js and Python
- Experience with CI/CD and REST APIs
- Required: Kubernetes and Docker

Nice to have:
- WebRTC experience`;

const jdEntries = () => analyzeJobDescription(JD);
const plan = () => buildOptimizationPlan(RESUME, jdEntries());
const changeOf = (p, id) => p.changes.find((c) => c.id === id);

// ── Full-resume extraction ──────────────────────────────────────────────────

test("extraction covers every resume section with evidence", () => {
  const rk = extractResumeKeywords(RESUME);
  const byArea = {};
  for (const e of rk.entries) for (const a of e.areas) (byArea[a] = byArea[a] || []).push(e.term);
  assert.ok(byArea.headline.includes("software engineer"), "headline role missing");
  assert.ok(byArea.headline.includes("full stack"), "headline competency missing");
  // Prose in the summary yields lexicon terms only — phrase extraction is
  // enumeration-gated on the resume side ("web applications" is a sentence
  // fragment, not a claimed skill).
  assert.ok(byArea.summary.includes("software engineer"), "summary lexicon terms missing");
  assert.ok(!byArea.summary.includes("web applications"), "prose phrase leaked into summary");
  assert.ok(byArea.projects.includes("postgresql") && byArea.projects.includes("next.js"), "project tech missing");
  assert.ok(byArea.skills.includes("react") && byArea.skills.includes("redis"), "skills missing");
  for (const e of rk.entries) assert.ok(e.evidence.length > 0, `no evidence for ${e.term}`);
});

test("dart extracts in skills context but not prose", () => {
  const skills = analyzeJobDescription("Flutter · Dart · Firebase", { allowPlain: true }).map((e) => e.term);
  assert.ok(skills.includes("dart"));
  const dense = analyzeJobDescription("Flutter · Dart · Firebase").map((e) => e.term);
  assert.ok(dense.includes("dart"));
  const prose = analyzeJobDescription("The dart flew across the room quickly").map((e) => e.term);
  assert.ok(!prose.includes("dart"));
});

test("github extracts as a tool in skills, never from contact urls", () => {
  const skills = analyzeJobDescription("Git · GitHub · Docker", { allowPlain: true }).map((e) => e.term);
  assert.ok(skills.includes("github"));
  const contact = analyzeJobDescription("GitHub: https://github.com/user123 Portfolio: me.dev").map((e) => e.term);
  assert.ok(!contact.includes("github"));
});

test("professional roles are categorised separately from technical skills", () => {
  const entries = analyzeJobDescription("Full Stack Software Engineer with React skills");
  const role = entries.find((e) => e.term === "software engineer");
  const comp = entries.find((e) => e.term === "full stack");
  const tech = entries.find((e) => e.term === "react");
  assert.equal(role.category, "role");
  assert.equal(comp.category, "competency");
  assert.equal(tech.category, "technical");
});

// ── Matching against the whole resume ───────────────────────────────────────

test("a JD term present only outside Skills still counts as matched", () => {
  // "python" lives only in the internship entry — it must be matched, never
  // treated as missing.
  const p = plan();
  assert.ok(p.matched.includes("python"), "python should match from experience");
  assert.ok(!p.unsupported.some((u) => u.term === "python"));
  assert.ok(!p.missing.includes("python"));
});

test("missing JD terms are skill gaps — no practice inference, ever", () => {
  const p = plan();
  const unsupported = p.unsupported.map((u) => u.term);
  // GitHub Actions does NOT prove CI/CD experience. Firebase does not prove
  // AWS. Real-time messaging does not prove WebRTC. Every missing term is a
  // genuine gap — nothing may be proposed for it.
  assert.ok(unsupported.includes("ci/cd"), "ci/cd must be a gap — GitHub Actions is not CI/CD experience");
  assert.ok(unsupported.includes("kubernetes"));
  assert.ok(unsupported.includes("webrtc"));
  assert.ok(unsupported.includes("docker"));
  for (const c of p.incorporable) assert.equal(c.via, "present", `${c.term} must be direct-evidence only`);
  assert.equal(p.stats.supported, 0, "no 'supported' tier may exist");
});

// ── Rewrites (Operation A: writing only) ────────────────────────────────────

test("no keyword injection — no appended keyword sentences or 'using X' clauses", () => {
  const p = plan();
  for (const ch of p.changes) {
    assert.ok(!/hands[- ]on experience with/i.test(ch.after), `keyword sentence appended in ${ch.id}`);
    // A "using/with X" tech clause may only exist if it existed before.
    const usingIn = (t) => (String(t).match(/\b(?:using|with|via|leveraging)\s+[A-Z][\w.+/#-]*/g) || []);
    assert.deepEqual(usingIn(ch.after), usingIn(ch.before), `tech clause injected in ${ch.id}`);
  }
});

test("strong writing is left untouched — no change is invented for coverage", () => {
  const p = plan();
  // The summary is already well-written: no keyword-stuffing, no fake change.
  assert.ok(!changeOf(p, "summary"), "summary must not be changed just to add keywords");
});

test("experience bullets get stronger verbs and polish, nothing else", () => {
  const p = plan();
  const e0 = changeOf(p, "exp-0");
  assert.ok(e0, "entry 0 has a weak verb — a change should be proposed");
  assert.ok(e0.after.includes("Developed the PostFlow admin panel"), "weak verb not upgraded");
  assert.ok(e0.why.some((w) => w.includes("Worked on")), "why does not name the verb upgrade");
  assert.ok(!/\busing\b/i.test(e0.after), "technology woven into a bullet");
  const e1 = changeOf(p, "exp-1");
  // Both bullets in entry 1 are already strong — no change for coverage.
  assert.ok(!e1, "entry 1 is already well-written — no change expected");
});

test("every change carries original / suggested / why / jdRelevance / evidence", () => {
  const p = plan();
  assert.ok(p.changes.length > 0);
  for (const ch of p.changes) {
    assert.ok("original" in ch && "suggested" in ch, `${ch.id} missing original/suggested`);
    assert.ok(Array.isArray(ch.why) && ch.why.length > 0, `${ch.id} has no why`);
    assert.ok(Array.isArray(ch.jdRelevance), `${ch.id} missing jdRelevance`);
    assert.ok(ch.evidence != null && ch.evidence !== "", `${ch.id} missing evidence`);
  }
});

test("writing polish: filler, wordiness, punctuation, first person, dedupe", () => {
  const r = {
    profile: { summary: "full stack developer very passionate about products in order to delight users" },
    skills: [],
    experience: [{ role: "Dev", company: "X", details: "I built REST endpoints\nBuilt REST endpoints\nimproved p95 latency" }],
    projects: [],
  };
  const p = buildOptimizationPlan(r, jdEntries());
  const s = changeOf(p, "summary");
  assert.ok(s, "weak summary should be polished");
  assert.equal(s.after, "Full stack developer passionate about products to delight users.");
  const e = changeOf(p, "exp-0");
  assert.equal(e.after, "Built REST endpoints.\nImproved p95 latency.");
});

// ── Grammar-aware rewrites (regression: real review-dialog defects) ─────────

test("weak openers before gerunds convert the gerund, not the phrase", () => {
  const r = {
    skills: [],
    experience: [{
      role: "Full Stack Software Engineer", company: "Vezeon PVT LTD",
      details: "Responsible for designing, developing, and maintaining mobile applications and websites.",
    }],
    projects: [],
  };
  const e = changeOf(buildOptimizationPlan(r, jdEntries()), "exp-0");
  assert.ok(e, "weak opener should be rewritten");
  assert.equal(e.after, "Designed, developed, and maintained mobile applications and websites.");
  assert.ok(!/\b(?:Owned|responsible)\b/i.test(e.after), "broken 'Owned designing' rewrite");
});

test("unconvertible gerunds drop the prefix instead of a verb-gerund mashup", () => {
  const r = {
    skills: [],
    experience: [
      { role: "Intern", company: "X", details: "Was involved in building test cases.\nResponsible for researching new tooling.\nResponsible for being the on-call contact." },
    ],
    projects: [],
  };
  const e = changeOf(buildOptimizationPlan(r, jdEntries()), "exp-0");
  // "researching" converts regularly → "Researched"; "being" cannot → the
  // participle opener is kept rather than producing "Owned being …".
  assert.equal(e.after, "Built test cases.\nResearched new tooling.\nBeing the on-call contact.");
});

test("phantom diffs never surface: whitespace/punctuation-only changes are suppressed", () => {
  const r = {
    skills: [],
    experience: [],
    projects: [
      { name: "KyberQ", details: "Developed KyberQ, a privacy-focused mobile application. " },
      { name: "TaxCounter", details: "Developed TaxCounter, a web-based tax calculation platform" },
    ],
  };
  const p = buildOptimizationPlan(r, jdEntries());
  assert.ok(!changeOf(p, "proj-0"), "trailing whitespace must not produce a suggestion");
  assert.ok(!changeOf(p, "proj-1"), "a bare terminal period is not worth a review row");
  for (const ch of p.changes) {
    assert.notEqual(
      ch.after.replace(/[^\p{L}\p{N}]+/gu, " ").trim(),
      ch.before.replace(/[^\p{L}\p{N}]+/gu, " ").trim(),
      `${ch.id} differs only in punctuation/whitespace`,
    );
  }
});

test("mid-sentence article casing is corrected without touching acronyms", () => {
  const r = {
    skills: [],
    experience: [],
    projects: [{ name: "SafeApp", details: "Built SafeApp, A feature-rich secure messaging app." }],
  };
  const proj = changeOf(buildOptimizationPlan(r, jdEntries()), "proj-0");
  assert.equal(proj.after, "Built SafeApp, a feature-rich secure messaging app.");
});

test("repeated bullet openers inside one entry get synonymous alternates", () => {
  const r = {
    skills: [],
    experience: [],
    projects: [{ name: "Mono", details: "Developed the API.\nDeveloped the dashboard.\nDeveloped the CLI tool." }],
  };
  const e = changeOf(buildOptimizationPlan(r, jdEntries()), "proj-0");
  assert.equal(e.after, "Developed the API.\nEngineered the dashboard.\nCreated the CLI tool.");
  assert.equal(e.why.filter((w) => w.includes("varied repeated opener")).length, 2);
});

test("identical bullets are still dropped, not kept as re-worded duplicates", () => {
  const r = {
    skills: [],
    experience: [],
    projects: [{ name: "Dup", details: "Developed the API.\nDeveloped the API.\nBuilt the CLI." }],
  };
  const e = changeOf(buildOptimizationPlan(r, jdEntries()), "proj-0");
  assert.equal(e.after, "Developed the API.\nBuilt the CLI.");
});

// ── User-directed gap claiming ──────────────────────────────────────────────

test("gap placements: skills destination appends the display term once", () => {
  const p = plan(); // kubernetes/docker/webrtc/ci-cd are unsupported here
  const r = applyGapPlacements(RESUME, p, [{ term: "kubernetes", dest: "skills" }]);
  assert.ok(r.skills.includes("Kubernetes"));
  assert.equal(r.skills.length, RESUME.skills.length + 1);
  // Unknown terms and empty placements are no-ops.
  assert.equal(applyGapPlacements(RESUME, p, [{ term: "nope", dest: "skills" }]), RESUME);
  assert.equal(applyGapPlacements(RESUME, p, []), RESUME);
  assert.equal(RESUME.skills.length, 8, "original resume mutated");
});

test("gap placements: project destination weaves a closing clause", () => {
  const p = plan();
  const r = applyGapPlacements(RESUME, p, [
    { term: "kubernetes", dest: "proj-0" },
    { term: "docker", dest: "proj-0" },
  ]);
  const d = r.projects[0].details;
  assert.ok(d.startsWith(RESUME.projects[0].details.trim()), "original text preserved");
  assert.ok(/Built with Kubernetes and Docker\.$/.test(d), `clause woven in: ${d.slice(-80)}`);
});

test("weaveTermsIntoDetails: terminal punctuation, multi-line, dedupe, categories", () => {
  // Missing terminal punctuation gets fixed before the clause is appended.
  assert.equal(
    weaveTermsIntoDetails("Developed the thing", [{ display: "Redis", category: "technical" }]),
    "Developed the thing. Built with Redis."
  );
  // Appends to the last non-empty line of a bulleted block.
  assert.equal(
    weaveTermsIntoDetails("Built the API.\nShipped the CLI.\n", [{ display: "OAuth", category: "technical" }]),
    "Built the API.\nShipped the CLI. Built with OAuth."
  );
  // Terms already named in the text are not claimed twice.
  assert.equal(
    weaveTermsIntoDetails("Built with Redis already.", [{ display: "Redis", category: "technical" }]),
    "Built with Redis already."
  );
  // Practices/competencies use a different verb than technologies.
  assert.equal(gapClauseFor([{ display: "Code Review", category: "competency" }]), "Applied Code Review.");
  assert.equal(
    gapClauseFor([{ display: "NestJS", category: "technical" }, { display: "Code Review", category: "competency" }]),
    "Built with NestJS. Applied Code Review."
  );
  // Practice-shaped technical terms (sub: professional/engineering) read as
  // "Applied" even when the lexicon files them under a technical category.
  assert.equal(gapClauseFor([{ display: "Git Workflows", term: "git workflows", category: "technical" }]), "Applied Git Workflows.");
});

test("empty details still produce a grammatical paragraph", () => {
  assert.equal(
    weaveTermsIntoDetails("", [{ display: "Redis", category: "technical" }, { display: "OAuth", category: "technical" }]),
    "Built with Redis and OAuth."
  );
});

test("unsupported JD terms never appear in any proposed text", () => {
  const p = plan();
  const allText = p.changes.map((c) => c.after).join("\n").toLowerCase();
  for (const u of p.unsupported) {
    assert.ok(!allText.includes(u.term), `unsupported term ${u.term} written into resume`);
    assert.ok(!allText.includes(u.display.toLowerCase()), `unsupported display ${u.display} written into resume`);
  }
});

test("skills keep genuine entries, surface evidenced terms only", () => {
  const p = plan();
  const s = changeOf(p, "skills");
  assert.ok(s, "skills change expected");
  const afterList = s.afterList;
  for (const keep of ["React", "Next.js", "PostgreSQL", "Redis", "Git", "GitHub Actions", "REST APIs"]) {
    assert.ok(afterList.includes(keep), `existing skill dropped: ${keep}`);
  }
  // Python is evidenced in experience — it may be listed. CI/CD/Kubernetes/
  // WebRTC/Docker have no evidence — they must never appear.
  assert.ok(afterList.includes("Python"), "evidenced term not surfaced into skills");
  for (const gap of ["CI/CD", "Kubernetes", "WebRTC", "Docker"]) {
    assert.ok(!afterList.includes(gap), `unevidenced gap listed: ${gap}`);
  }
  // Roles never surface into Skills even when evidenced in the headline.
  const sTerms = s.terms.map((t) => t.term);
  assert.ok(!sTerms.some((t) => t.includes("engineer") || t.includes("developer")), "role title surfaced as a skill");
  // "rest" canonical is already covered by the "REST APIs" skill — no dupe.
  assert.equal(afterList.filter((t) => t.toLowerCase().includes("rest")).length, 1, "REST duplicated");
  assert.equal(new Set(afterList.map((t) => t.toLowerCase())).size, afterList.length, "duplicate skills");
});

// ── Application ─────────────────────────────────────────────────────────────

test("applyOptimizationPlan applies only selected changes immutably", () => {
  const p = plan();
  const next = applyOptimizationPlan(RESUME, p, ["skills", "exp-0"]);
  assert.notDeepEqual(next.skills, RESUME.skills, "skills not applied");
  assert.notEqual(next.experience[0].details, RESUME.experience[0].details, "exp-0 not applied");
  // Unselected sections stay identical; original object untouched.
  assert.equal(next.profile.summary, RESUME.profile.summary);
  assert.equal(RESUME.skills.length, 8, "original resume mutated");
});

test("applying all changes reproduces the full plan", () => {
  const p = plan();
  const next = applyOptimizationPlan(RESUME, p);
  for (const ch of p.changes) {
    if (ch.id === "summary") assert.equal(next.profile.summary, ch.after);
    if (ch.id === "skills") assert.deepEqual(next.skills, ch.afterList);
    if (ch.id.startsWith("exp-")) assert.equal(next.experience[ch.index].details, ch.after);
    if (ch.id.startsWith("proj-")) assert.equal(next.projects[ch.index].details, ch.after);
  }
});

test("resolveJdEntries maps surface forms to canonical engine terms", () => {
  const local = analyzeJobDescription("Required: Docker, Kubernetes and CI/CD pipelines. Nice to have: WebRTC.");
  const resolved = resolveJdEntries(["CI/CD pipelines", "webrtc", "Unknown Custom Tool"], [{ term: "CI/CD pipelines", category: "technical", priority: "critical" }], local);
  const cicd = resolved.find((r) => r.surface === "CI/CD pipelines");
  assert.equal(cicd.term, "ci/cd");
  assert.equal(cicd.priority, "critical");
  assert.equal(resolved.find((r) => r.surface === "webrtc").term, "webrtc");
  assert.equal(resolved.find((r) => r.surface === "Unknown Custom Tool").term, "unknown custom tool");
});

test("empty resume produces no fabricated changes", () => {
  const p = buildOptimizationPlan({ profile: {}, experience: [], projects: [], skills: [] }, jdEntries());
  assert.equal(p.stats.matched, 0);
  assert.ok(p.unsupported.length >= 1);
  assert.equal(p.changes.length, 0, "no improvements can exist with no content");
  // Nothing is invented — every incorporable term is present-evidence only.
  for (const c of p.incorporable) assert.equal(c.via, "present");
});

test("re-optimization after apply produces zero duplicate changes", () => {
  const first = plan();
  const optimized = applyOptimizationPlan(RESUME, first);
  const second = buildOptimizationPlan(optimized, jdEntries());
  // Everything incorporable was already written — nothing should be proposed
  // again (no duplicated sentences, no repeated skill adds).
  assert.equal(second.changes.length, 0);
  assert.equal(second.incorporated.length, 0);
  // And the once-missing supported terms now count as matched.
  for (const c of first.incorporated) {
    assert.ok(second.matched.includes(c.term), `re-proposed: ${c.term}`);
  }
});

test("plan stats reconcile: matched + missing covers every JD entry", () => {
  const p = plan();
  assert.equal(p.stats.matched + p.stats.missing, p.matched.length + p.missing.length);
  assert.equal(p.unsupported.length, p.stats.unsupported);
  for (const u of p.unsupported) assert.ok(p.missing.includes(u.term));
});
