// Unit tests for the JD keyword extraction + ATS matching engine.
// Covers phrase extraction, categorisation, priority inference, generic-noise
// filtering, normalised/synonym matching and false-positive prevention.
import test from "node:test";
import assert from "node:assert/strict";
import {
  analyzeJobDescription,
  analyzeKeywords,
  matchKeywordsToResume,
} from "../src/lib/resume/keywords.js";

// Representative Full Stack Software Engineer JD used as the validation case.
const FS_JD = `Full Stack Software Engineer

We are looking for a Full Stack Software Engineer to build and scale our production web services.

Responsibilities:
- Design and implement backend services and APIs used by millions of users
- Contribute to software architecture and system design decisions
- Build real-time streaming features for interactive sessions
- Collaborate with different teams on complex technical products

Requirements:
- Strong proficiency in Python, Ruby or JavaScript
- Experience with React and modern frontend development
- Familiarity with Linux environments and production systems
- Hands-on experience with AWS or Google Cloud Platform
- Required: Docker, Kubernetes and CI/CD pipelines
- Solid understanding of software architecture and API development

Nice to have:
- WebRTC, OpenTelemetry or other real-time streaming protocols
- Experience with GPU-based applications
- Session orchestration and machine lifecycle management
- Familiarity with distributed systems and event streaming

We offer competitive salary and great benefits.`;

const terms = (entries) => entries.map((e) => e.term);
const byTerm = (entries, term) => entries.find((e) => e.term === term);

// ── Extraction ──────────────────────────────────────────────────────────────

test("extracts multi-word technical phrases whole", () => {
  const got = terms(analyzeJobDescription(FS_JD));
  for (const phrase of [
    "software architecture", "system design", "backend services", "api development",
    "machine lifecycle management", "session orchestration", "real-time streaming",
    "gpu-based applications", "production web services", "distributed systems",
    "event streaming", "frontend development",
  ]) {
    assert.ok(got.includes(phrase), `missing phrase: ${phrase}`);
  }
});

test("extracts all expected technologies from the validation JD", () => {
  const got = terms(analyzeJobDescription(FS_JD));
  for (const tech of ["python", "ruby", "javascript", "react", "api", "linux", "aws", "gcp", "docker", "kubernetes", "ci/cd", "webrtc", "opentelemetry"]) {
    assert.ok(got.includes(tech), `missing technology: ${tech}`);
  }
});

test("generic noise words are not extracted as keywords", () => {
  const got = terms(analyzeJobDescription(FS_JD));
  for (const junk of ["different", "contribute", "client", "products", "technical", "familiarity", "complex", "development", "applications", "services", "implement", "millions", "sessions", "interactive", "protocols", "cloud", "google", "apis", "design", "decisions"]) {
    assert.ok(!got.includes(junk), `noise leaked: ${junk}`);
  }
});

test("generic words still count inside meaningful phrases", () => {
  const got = terms(analyzeJobDescription("Required: api development and production applications experience."));
  assert.ok(got.includes("api development"));
  assert.ok(!got.includes("development"));
});

test("extraction works on unseen JDs, not just the validation case", () => {
  const jd = `Data Engineer\nRequirements:\n- Strong experience with Apache Spark, Airflow and dbt\n- SQL and data modeling required\nNice to have:\n- Snowflake or BigQuery\n- Stream processing with Kafka`;
  const got = terms(analyzeJobDescription(jd));
  for (const t of ["spark", "airflow", "dbt", "sql", "data modeling", "snowflake", "bigquery", "stream processing", "kafka"]) {
    assert.ok(got.includes(t), `missing: ${t}`);
  }
});

// ── Categorisation ──────────────────────────────────────────────────────────

test("keywords are categorised into technical / competency / soft", () => {
  const entries = analyzeJobDescription(FS_JD + "\n- Excellent communication and mentoring skills required.");
  assert.equal(byTerm(entries, "python")?.category, "technical");
  assert.equal(byTerm(entries, "system design")?.category, "competency");
  assert.equal(byTerm(entries, "machine lifecycle management")?.category, "competency");
  assert.equal(byTerm(entries, "communication")?.category, "soft");
  assert.equal(byTerm(entries, "mentoring")?.category, "soft");
});

// ── Prioritisation ──────────────────────────────────────────────────────────

test("requirements-section terms outrank nice-to-have terms", () => {
  const entries = analyzeJobDescription(FS_JD);
  const pri = (t) => byTerm(entries, t)?.priority;
  assert.equal(pri("python"), "critical");
  assert.equal(pri("kubernetes"), "critical");
  assert.equal(pri("docker"), "critical");
  assert.equal(pri("react"), "critical");
  assert.equal(pri("webrtc"), "nice");
  assert.equal(pri("opentelemetry"), "nice");
  assert.equal(pri("session orchestration"), "nice");
  assert.equal(pri("machine lifecycle management"), "nice");
  assert.equal(pri("distributed systems"), "nice");
});

test("explicit required cues beat section-default priority", () => {
  const entries = analyzeJobDescription("- Required: Docker\n- Terraform is nice to have\n- Mentioned somewhere: redis");
  const pri = (t) => byTerm(entries, t)?.priority;
  assert.equal(pri("docker"), "critical");
  assert.equal(pri("terraform"), "nice");
  assert.equal(pri("redis"), "medium");
});

test("a nice-to-have section caps priority even with strong inline language", () => {
  const entries = analyzeJobDescription("Requirements:\n- Python required\n\nNice to have:\n- Experience with WebRTC and GPU-based applications");
  assert.equal(byTerm(entries, "python")?.priority, "critical");
  assert.equal(byTerm(entries, "webrtc")?.priority, "nice");
  assert.equal(byTerm(entries, "gpu-based applications")?.priority, "nice");
});

test("results are ordered mandatory first, optional last", () => {
  const entries = analyzeJobDescription(FS_JD);
  const rank = { critical: 0, high: 1, medium: 2, nice: 3 };
  const ranks = entries.map((e) => rank[e.priority]);
  assert.deepEqual(ranks, [...ranks].sort((a, b) => a - b));
});

// ── Matching ────────────────────────────────────────────────────────────────

test("exact and normalized matching", () => {
  const entries = analyzeJobDescription("Required: TypeScript and PostgreSQL.");
  const { matched, missing } = matchKeywordsToResume(entries, "typescript, Postgres experience");
  assert.equal(matched.length, 2);
  assert.equal(missing.length, 0);
});

test("synonym and equivalent-technology matching", () => {
  const entries = analyzeJobDescription("Required: Google Cloud Platform, Kubernetes, JavaScript.");
  const resume = "Worked on GCP with k8s; strong JS background.";
  const { matched, missing } = matchKeywordsToResume(entries, resume);
  assert.deepEqual(terms(matched).sort(), ["gcp", "javascript", "kubernetes"].sort());
  assert.equal(missing.length, 0);
});

test("singular/plural variations match", () => {
  const entries = analyzeJobDescription("Required: distributed systems and APIs.");
  const { matched } = matchKeywordsToResume(entries, "Built a distributed system and shipped an api.");
  assert.ok(terms(matched).includes("distributed systems"));
  assert.ok(terms(matched).includes("api"));
});

test("no false positives from related generic words", () => {
  const entries = analyzeJobDescription("Required: REST APIs, GraphQL, system design.");
  const resume = "Designed restaurant menus; rapid prototyping; graphics designer for a systems integrator.";
  const { matched, missing } = matchKeywordsToResume(entries, resume);
  assert.equal(matched.length, 0, `false matches: ${terms(matched)}`);
  assert.equal(missing.length, 3);
});

test("multi-word terms only match as whole phrases", () => {
  const entries = analyzeJobDescription("Required: api development experience.");
  const partial = "api design work and mobile development";
  const { missing } = matchKeywordsToResume(entries, partial);
  assert.ok(terms(missing).includes("api development"));
});

test("go/c style ambiguous terms only match via distinctive variants", () => {
  const entries = analyzeJobDescription("Required: Golang services.");
  const { matched, missing } = matchKeywordsToResume(entries, "we go above and beyond to ship products");
  assert.equal(matched.length, 0);
  assert.ok(missing.length >= 1);
});

test("urls, emails and package ids never leak as keywords", () => {
  const entries = analyzeJobDescription(
    "MAHAM SAEED\nmaham.info@gmail.com https://github.com/mahamsaeed12\n" +
    "Launched https://estateinfoproperties.com and httos//postflow.novexahub.live/\n" +
    "Crypto app https://github.com/mahams12/crypto roles: admin/seller/buyer\n" +
    "Store link https://play.google.com/store/apps/details?id=com.ark.kiyberq\n" +
    "React and Node.js experience"
  );
  const all = terms(entries);
  const junk = all.filter((t) => /[/=@]|\.(com|net|org|io|dev|app|live)|https|maham|saeed|admin|seller|buyer|kiyberq|id\d/.test(t));
  assert.deepEqual(junk, [], `leaked junk: ${junk.join(", ")}`);
  assert.ok(all.includes("react") && all.includes("node.js"));
});

test("all-caps names and section headings are not acronyms", () => {
  const entries = analyzeJobDescription("MAHAM SAEED\nFULL STACK SOFTWARE ENGINEER\nEDUCATION\nSkills: React, Docker\n- Terraform is nice to have\n- Also Redis mentioned");
  const all = terms(entries);
  for (const furniture of ["maham", "saeed", "education"]) {
    assert.ok(!all.includes(furniture), `leaked furniture: ${furniture}`);
  }
  assert.ok(all.includes("full stack"));
  const pri = (t) => byTerm(entries, t)?.priority;
  assert.equal(pri("terraform"), "nice");
  assert.equal(pri("redis"), "medium");
});

test("displayTerm formats JD terms for the Skills list", async () => {
  const { displayTerm } = await import("../src/lib/resume/keywords.js");
  assert.equal(displayTerm("ci/cd"), "CI/CD");
  assert.equal(displayTerm("rest apis"), "REST APIs");
  assert.equal(displayTerm("webrtc"), "WebRTC");
  assert.equal(displayTerm("gcp"), "GCP");
  assert.equal(displayTerm("javascript"), "JavaScript");
  assert.equal(displayTerm("node.js"), "Node.js");
  assert.equal(displayTerm("real-time streaming"), "Real-Time Streaming");
  assert.equal(displayTerm("machine lifecycle management"), "Machine Lifecycle Management");
  assert.equal(displayTerm("devops"), "DevOps");
});

test("locations, statuses, levels and project names are not keywords", () => {
  const entries = analyzeJobDescription(
    "MAHAM SAEED\n" +
    "FULL STACK SOFTWARE ENGINEER | REACT.JS & NODE.JS\n" +
    "maham.info@gmail.com 0309-4457115 Lahore, Pakistan\n" +
    "https://maham-profile.vercel.app/ GitHub: https://github.com/mahamsaeed12\n" +
    "SOFTWARE & SKILLS\n" +
    "React · Next.js · TypeScript · Python / FastAPI · Firebase · MongoDB · Redis · Docker · Nginx · JWT · RBAC · PyTorch · Vitest\n" +
    "PROFESSIONAL EXPERIENCE\n" +
    "FULL STACK SOFTWARE ENGINEER Apr 2025 - Present\n" +
    "SafeApp Technologies, Hybrid\n" +
    "Publish once, goes live everywhere. Built the PostFlow admin panel.\n" +
    "SOFTWARE ENGINEERING INTERN Jun 2025 - Aug 2025\n" +
    "Pangea Global Enterprises (PGE), Lahore\n" +
    "PROJECTS\n" +
    "Built PostFlow using Next.js, Node.js, PostgreSQL and Redis.\n" +
    "KyberQ app - https://play.google.com/store/apps/details?id=com.ark.kiyberq\n" +
    "EDUCATION\n" +
    "Intermediate in Computer Science, FSc\n" +
    "LANGUAGES\n" +
    "Urdu - Native\n" +
    "English - Intermediate"
  );
  const all = terms(entries);
  const furniture = ["lahore", "intermediate", "live", "present", "publish", "pge", "postflow", "safeapp", "kyberq", "matriculation", "native", "fsc", "urdu", "english", "maham", "saeed", "pakistan", "hybrid", "pangea", "technologies", "intern", "projects", "education", "languages"];
  const leaked = all.filter((t) => furniture.includes(t));
  assert.deepEqual(leaked, [], `furniture leaked: ${leaked.join(", ")}`);
  // Genuine technologies inside project descriptions and skills stay intact.
  for (const tech of ["react", "next.js", "typescript", "python", "fastapi", "firebase", "mongodb", "redis", "docker", "nginx", "jwt", "rbac", "pytorch", "vitest", "node.js", "postgresql", "full stack", "software engineer"]) {
    assert.ok(all.includes(tech), `genuine tech missing: ${tech}`);
  }
});

test("project names are not skills but their technologies are", () => {
  const entries = analyzeJobDescription("Built PostFlow using Next.js, Node.js, PostgreSQL and Redis. Shipped SafeApp and KyberQ on Flutter.");
  const all = terms(entries);
  for (const tech of ["next.js", "node.js", "postgresql", "redis", "flutter"]) {
    assert.ok(all.includes(tech), `missing: ${tech}`);
  }
  for (const product of ["postflow", "safeapp", "kyberq"]) {
    assert.ok(!all.includes(product), `project name leaked: ${product}`);
  }
});

test("every extracted term carries evidence and an area", () => {
  const entries = analyzeJobDescription("SKILLS\nReact, Docker\nEXPERIENCE\nBuilt APIs with Node.js");
  const react = byTerm(entries, "react");
  const node = byTerm(entries, "node.js");
  assert.ok(react.evidence.length > 0 && react.area.length > 0);
  assert.ok(node.evidence.includes("Built APIs"));
  assert.ok(node.area.includes("experience"));
});

test("missing keywords stay separate from matched keywords", () => {
  const res = analyzeKeywords({
    jobDescription: FS_JD,
    resumeText: "react typescript python docker kubernetes linux git agile system design",
  });
  for (const t of res.matchedKeywords) assert.ok(res.jdKeywords.includes(t));
  for (const t of res.missingKeywords) assert.ok(res.jdKeywords.includes(t));
  assert.deepEqual([...res.matchedKeywords, ...res.missingKeywords].sort(), [...res.jdKeywords].sort());
  assert.ok(res.matchedKeywords.includes("python"));
  assert.ok(res.missingKeywords.includes("webrtc"));
  assert.ok(res.missingKeywords.includes("machine lifecycle management"));
});

// ── Result shape & statistics ───────────────────────────────────────────────

test("analyzeKeywords returns detail metadata for every JD term", () => {
  const res = analyzeKeywords({ jobDescription: FS_JD, resumeText: "python react docker" });
  assert.equal(res.jdKeywords.length, res.keywordDetails.length);
  for (const d of res.keywordDetails) {
    assert.ok(["technical", "competency", "soft", "role"].includes(d.category), `bad category: ${d.term}`);
    assert.ok(["critical", "high", "medium", "nice"].includes(d.priority), `bad priority: ${d.term}`);
  }
  assert.equal(new Set(res.jdKeywords).size, res.jdKeywords.length); // unique terms
});

test("suggestions carry category, priority and a reason", () => {
  const res = analyzeKeywords({ jobDescription: FS_JD, resumeText: "" });
  assert.ok(res.suggestions.length > 0);
  for (const s of res.suggestions) {
    assert.ok(s.term && s.reason && s.category && s.priority);
  }
});

test("no keywords are fabricated — empty JD yields empty output", () => {
  const res = analyzeKeywords({ jobDescription: "", resumeText: "react python" });
  assert.equal(res.jdKeywords.length, 0);
  assert.equal(res.matchedKeywords.length, 0);
});

// ── Real-CV extraction accuracy (regression) ────────────────────────────────

import {
  extractResumeKeywords,
  canonicalTerm,
  dedupeTerms,
  displayTerm,
  keywordSub,
  stripSkillLabel,
} from "../src/lib/resume/keywords.js";
import { resolveJdEntries } from "../src/lib/resume/optimize.js";

const USER_CV = {
  profile: {
    fullName: "Test User",
    headline: "Full Stack Software Engineer",
    summary: "Full Stack Engineer with 5+ years building web and mobile applications using React, Next.js, TypeScript and Node.js. Experienced with REST APIs, Firebase, MongoDB and Redis.",
  },
  experience: [{
    role: "Software Engineer", company: "Confidential military - operations client", location: "Lahore", start: "2021", end: "Present",
    details: "Built an Android application using Flutter, Dart and Firebase with background worker orchestration.\nDeveloped REST APIs with Python and FastAPI.\nImplemented OAuth 2.0, JWT and RBAC authentication.\nDeployed with Docker and Nginx on Vercel.\nUsed PyTorch, TensorFlow Lite and Hugging Face for on-device inference.\nPublish updates via Google Play Console and App Store Connect.",
  }],
  projects: [{
    name: "PostFlow", role: "Developer",
    details: "Built PostFlow using Next.js, Node.js, PostgreSQL and Redis.\nIntegrated OpenAI API for content generation.\nTested with pytest and Vitest.",
  }],
  education: [{ degree: "BS Computer Science", school: "Lahore University", details: "Intermediate FSc, Matriculation" }],
  skills: [
    "Programming: JavaScript / TypeScript / Python / Dart",
    "Frontend: React, Next.js, Tailwind CSS, Redux, Flutter",
    "Backend: Node.js, FastAPI, REST APIs",
    "Databases: MongoDB, Firebase, Redis",
    "DevOps & Security: Docker, Nginx, Git, GitHub, OAuth 2.0, JWT, RBAC",
    "AI: OpenAI API, TensorFlow Lite, PyTorch, Hugging Face",
    "Platforms: Vercel, Google Play Console, App Store Connect",
    "Testing: pytest, Vitest",
  ],
  languages: ["English", "Urdu"],
};

const cvTerms = () => terms(extractResumeKeywords(USER_CV).entries);

test("must-extract technologies all survive resume extraction", () => {
  const all = cvTerms();
  const expected = [
    "react", "next.js", "typescript", "javascript", "tailwind", "redux",
    "node.js", "python", "fastapi", "rest", "firebase", "mongodb", "redis",
    "flutter", "dart", "google play console", "app store connect",
    "openai api", "tensorflow lite", "pytorch", "hugging face", "docker",
    "nginx", "git", "oauth 2.0", "jwt", "rbac", "pytest", "vitest", "vercel",
  ];
  for (const t of expected) assert.ok(all.includes(t), `missing: ${t}`);
});

test("prose fragments and client names never become skills", () => {
  const all = cvTerms();
  const junk = [
    "confidential military - operations", "military - operations",
    "worker orchestration", "android worker orchestration",
    "android", "postflow", "lahore", "intermediate", "present",
    "publish", "ui", "user experience",
  ];
  for (const t of junk) assert.ok(!all.includes(t), `junk leaked: ${t}`);
});

test("every extracted resume term carries evidence, area and subcategory", () => {
  const entries = extractResumeKeywords(USER_CV).entries;
  for (const e of entries) {
    assert.ok(e.evidence?.length > 0, `no evidence: ${e.term}`);
    assert.ok(e.areas?.length > 0, `no area: ${e.term}`);
    assert.ok(e.sub?.length > 0, `no subcategory: ${e.term}`);
  }
  const py = byTerm(entries, "python");
  assert.equal(py.sub, "languages");
  assert.ok(py.areas.includes("experience") && py.areas.includes("skills"));
  const openaiApi = byTerm(entries, "openai api");
  assert.equal(openaiApi.sub, "apis");
  assert.ok(openaiApi.areas.includes("projects"));
});

test("skill-list labels are stripped, slashed skills split", () => {
  const entries = extractResumeKeywords(USER_CV).entries;
  const all = terms(entries);
  // "AI: OpenAI API" → OpenAI API, the "AI" label never extracts alone.
  assert.ok(all.includes("openai api"));
  assert.ok(!all.includes("ai"));
  // "DevOps & Security: …" → the label is not a keyword.
  assert.ok(!all.includes("devops"));
  // "Python / FastAPI" contributes both terms.
  assert.ok(all.includes("python") && all.includes("fastapi"));
  assert.equal(stripSkillLabel("AI: OpenAI API"), "OpenAI API");
  assert.equal(stripSkillLabel("Docker"), "Docker");
});

test("subcategories classify canonical terms into the refined groups", () => {
  const cases = {
    python: "languages", dart: "languages", javascript: "languages",
    html: "web", css: "web", sass: "web",
    "node.js": "runtimes",
    react: "frameworks", "tensorflow lite": "frameworks",
    mongodb: "databases", redis: "databases",
    docker: "infrastructure", "ci/cd": "infrastructure",
    vercel: "platforms", firebase: "platforms",
    "google play": "platforms", "google play console": "platforms",
    "app store": "platforms", "app store connect": "platforms",
    git: "tools", github: "tools", pytest: "tools", vitest: "tools",
    rest: "apis", "openai api": "apis", graphql: "apis",
    jwt: "security", "oauth 2.0": "security", rbac: "security", sso: "security",
    "full stack": "engineering", agile: "engineering", ai: "engineering",
    "user experience": "professional", ui: "professional", teamwork: "professional",
    "software engineer": "roles", "full stack developer": "roles", "devops engineer": "roles",
  };
  for (const [term, sub] of Object.entries(cases)) {
    assert.equal(keywordSub(term), sub, `${term} → ${keywordSub(term)}`);
  }
});

test("parent-child platform terms never double-extract", () => {
  // Evidence for the child ("App Store Connect") must not leak the parent.
  const conn = analyzeJobDescription("Supported releases through App Store Connect").map((e) => e.term);
  assert.ok(conn.includes("app store connect"));
  assert.ok(!conn.includes("app store"));
  const play = analyzeJobDescription("Shipped builds via Google Play Console").map((e) => e.term);
  assert.ok(play.includes("google play console"));
  assert.ok(!play.includes("google play"));
  // Both are preserved only when independently evidenced (real CV case).
  const both = extractResumeKeywords({ experience: [{ role: "Eng", details: "App live on the App Store.\nReleased via App Store Connect." }] });
  const all = terms(both.entries);
  assert.ok(all.includes("app store") && all.includes("app store connect"));
});

test("bare api is not a resume skill — specific families carry the signal", () => {
  const { entries } = extractResumeKeywords({
    projects: [{ name: "Recs", details: "Flutter app with YouTube, Spotify and TMDB APIs." }],
    skills: ["REST APIs"],
  });
  const all = terms(entries);
  assert.ok(all.includes("rest"));
  assert.ok(!all.includes("api"));
  // JD-side analysis keeps it — job keyword completeness matters there.
  assert.ok(terms(analyzeJobDescription("Experience with external APIs")).includes("api"));
});

test("canonical dedupe collapses surface variants only", () => {
  const out = dedupeTerms(["REST APIs", "REST API", "rest apis", "Node.js", "NodeJS", "Docker", "App Store", "App Store Connect"]);
  assert.deepEqual(out, ["REST APIs", "Node.js", "Docker", "App Store", "App Store Connect"]);
  assert.equal(canonicalTerm("OAuth 2.0"), "oauth 2.0");
  assert.equal(displayTerm("oauth 2.0"), "OAuth 2.0");
  assert.equal(displayTerm("openai api"), "OpenAI API");
  assert.equal(displayTerm("google play console"), "Google Play Console");
});

test("bare UI never extracts — only explicit UI/UX forms count", () => {
  const plain = extractResumeKeywords({ skills: ["UI", "React"], experience: [] });
  assert.ok(!terms(plain.entries).includes("ui"));
  const explicit = extractResumeKeywords({ experience: [{ role: "Designer", details: "Owned UI/UX design system delivery." }] });
  const ui = byTerm(explicit.entries, "ui");
  if (ui) assert.equal(ui.sub, "professional");
});

test("resume-side extraction does not fabricate — empty resume yields nothing", () => {
  const { entries } = extractResumeKeywords({});
  assert.equal(entries.length, 0);
});

test("JD phrase channel rejects duty fragments and possessives", () => {
  const jd = `Full Stack Software Engineer
We are looking for someone who can enjoy building scalable applications and solving complex engineering challenges. You will work on processes and production systems, improve cloud based services and run demanding applications where performance matters.
- Enhance modern frontend applications and improve system performance reliability
- Deliver improvements and engineering across browser based application streaming
- Step in your engineering journey, working on client's engineering challenges
- Powered applications serving millions; experienced engineering culture
Requirements: Ruby or Python, AWS or GCP, CI/CD, Kubernetes, system design`;
  const all = terms(analyzeJobDescription(jd));
  const junk = [
    "enjoy building scalable applications", "solving complex engineering",
    "processes and production systems", "improve cloud based services",
    "run demanding applications", "enhance modern frontend applications",
    "improve system performance reliability", "browser based application streaming",
    "step in your engineering", "client's engineering", "client s engineering",
    "powered applications", "experienced engineering", "improvements and engineering",
    "serving millions experienced engineering", "access high performance computing",
    "challenging products where performance",
  ];
  for (const j of junk) assert.ok(!all.includes(j), `junk leaked: ${j}`);
  for (const real of ["ruby", "python", "aws", "gcp", "ci/cd", "kubernetes", "system design"]) {
    assert.ok(all.includes(real), `real term lost: ${real}`);
  }
});

test("canonical JD stats: total === matched + missing on one entry set", () => {
  const entries = resolveJdEntries(["React", "Kubernetes", "CI/CD pipelines", "rest apis"], [], analyzeJobDescription("React Kubernetes rest apis docker"));
  const { matched, missing } = matchKeywordsToResume(entries, "react docker git");
  assert.equal(entries.length, matched.length + missing.length);
  assert.ok(matched.some((e) => e.term === "react"));
  assert.ok(missing.some((e) => e.term === "kubernetes"));
  assert.ok(new Set(entries.map((e) => e.term)).size === entries.length);
});
