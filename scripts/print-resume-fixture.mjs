// Headless-Chrome print harness for the resume builder.
// Usage: node /tmp/print-resume.mjs <out.pdf> [fixtureKey]
// Seeds localStorage with a fixture resume, loads ?view=editor, prints to PDF.
import { execFile } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import WebSocket from "ws";

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const args = process.argv.slice(2);
const measureMode = args.includes("--measure");
const hdrMode = args.includes("--headers");
const [out, fixtureKey = "syed"] = args.filter((a) => !a.startsWith("--"));
const BASE = "http://localhost:3000/resume-builder";

const photo = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><rect width="80" height="80" rx="40" fill="#5b7fa6"/><text x="40" y="50" font-size="28" text-anchor="middle" fill="#fff" font-family="Arial">SH</text></svg>');

const FIXTURES = {
  // Reconstruction of SYED_HAMZA_MEHDI_Resume.pdf — classic-style single
  // column, serif, block section bars, dense two-page content.
  syed: {
    id: "fixture-syed",
    title: "Syed fixture",
    template: "classic",
    accent: "#a84f36",
    design: { font: "serif", textSize: "normal", spacing: "compact", photoShape: "circle", showPhoto: true, photoPosition: "header", sectionStyle: "block", sidebarWidth: "34" },
    sectionOrder: ["profile", "education", "experience", "projects", "skills", "languages"],
    profile: {
      fullName: "SYED HAMZA MEHDI",
      headline: "Full Stack Software Engineer",
      email: "mehihamza1@gmail.com",
      phone: "+923044319234",
      location: "Lahore, Pakistan",
      website: "hamza-portfolio-livid.vercel.app",
      linkedin: "https://linkedin.com/in/syedhamza",
      github: "https://github.com/syedhamza",
      summary: "Software Engineering graduate from The University of Lahore, based in Lahore, Pakistan. Passionate about software development, mobile and web technologies, and building scalable, user-focused applications. Always eager to learn new technologies, solve complex problems, and contribute to innovative software solutions.",
      photo,
    },
    education: [
      { degree: "Software Engineering", school: "University of Lahore", location: "Lahore", start: "2022", end: "2026", gpa: "3.0", gpaScale: "4.0", level: "university" },
      { degree: "Intermediate Pre-Engineering", school: "Concordia Colleges", location: "Lahore", start: "2020", end: "2022", marks: "825", totalMarks: "1100", level: "school" },
      { degree: "Matric", school: "Fazaia Schools and Colleges", location: "Lahore", start: "2018", end: "2020", level: "school" },
    ],
    experience: [
      { role: "Full Stack Software Engineer", company: "Vezeon PVT LTD", location: "Hybrid", start: "Apr 2026", end: "Present", details: "Responsible for designing, developing, and maintaining mobile applications and websites for the organization. Handle end-to-end software development tasks, including frontend and backend development, database integration, API development, UI/UX implementation, debugging, testing, and deployment." },
      { role: "Full Stack Developer (Project-Based)", company: "Rathisoft Innovation", location: "Lahore, Pakistan", start: "Sep 2025", end: "Jan 2026", details: "Delivered a full client website on a fixed deadline, turning stakeholder feedback straight into shipped features." },
      { role: "Software Engineering Intern", company: "Pangea Global Enterprises (PGE)", location: "Lahore, Pakistan", start: "Jun 2025", end: "Aug 2025", details: "Built and tested React/Python web features in a 3-month internship, validating them with structured test cases." },
      { role: "Freelance Full Stack Developer", company: "Fiverr", location: "Remote", start: "2023", end: "2025", details: "Delivered paid client projects end-to-end, from requirements to deployment, with positive reviews." },
    ],
    projects: [
      { name: "SafeApp", role: "", links: [{ url: "https://play.google.com/store/apps/safeapp", label: "" }], details: "Built SafeApp, A feature-rich social networking and secure messaging application designed to provide users with an integrated communication and content-sharing experience. The platform combines real-time messaging, private conversations, multimedia sharing, WhatsApp-style status updates, and a TikTok-inspired short-video Reels feed. It incorporates end-to-end encrypted private messaging, Firebase-powered backend services, real-time database synchronization, push notifications, and optimized media handling. The application focuses on user privacy, seamless communication, performance optimization, and an intuitive mobile experience." },
      { name: "KyberQ", role: "", links: [{ url: "https://github.com/syed/kyberq", label: "" }, { url: "https://play.google.com/store/apps/kyberq", label: "" }, { url: "https://apps.apple.com/app/kyberq", label: "" }, { url: "https://kyberq.app", label: "" }], details: "Developed KyberQ, a privacy-focused mobile application designed to securely store and encrypt personal photos, videos, and documents. The application features Kyber512 post-quantum hybrid encryption, PIN and biometric authentication, hidden secondary vaults, encrypted albums, intruder detection, screenshot protection, and secure file management." },
      { name: "Postflow", role: "", links: [{ url: "https://postflow.app", label: "Live" }, { url: "https://github.com/syed/postflow", label: "" }], details: "Developed PostFlow, a SaaS platform designed to simplify social media management through account integration, content creation, scheduling, and publishing workflows. Integrated Instagram Graph API for account connectivity and publishing, with a scalable dashboard to manage social media content, streamline marketing operations, and improve publishing efficiency." },
      { name: "EstateLine Properties", role: "", links: [{ url: "https://estateline.pk", label: "Live" }, { url: "https://github.com/syed/estateline", label: "" }], details: "Developed a dynamic real estate platform featuring property listings for houses, plots, apartments, and commercial spaces. Built a comprehensive admin panel that allows administrators to add, update, and manage property listings, images, descriptions, pricing, website content, blogs, and other information dynamically without requiring code changes." },
      { name: "AI Content Recommendation App", role: "", links: [{ url: "https://github.com/syed/ai-recs", label: "" }, { url: "https://play.google.com/store/apps/airecs", label: "" }], details: "Developed an AI-powered content recommendation application that delivers personalized movies, music, and video suggestions based on users' interests, preferences, and detected voice moods. Integrated YouTube, Spotify, and TMDB APIs to provide relevant multimedia recommendations. Implemented voice mood detection using TensorFlow Lite and YAMNet, enabling mood-aware content suggestions through machine learning and intelligent recommendation techniques. Built using Flutter and Python-based AI technologies." },
      { name: "Nozama.ai", role: "", links: [{ url: "https://github.com/syed/nozama", label: "" }], details: "Developed Nozama AI, an intelligent e-commerce platform featuring an AI-powered chatbot designed to enhance the online shopping experience and automate customer interactions. The platform includes dedicated customer and admin portals, enabling businesses to manage products, monitor orders, handle customer queries, and streamline sales operations." },
      { name: "TaxCounter", role: "", links: [{ url: "https://taxcounter.pk", label: "Wesbite Link" }], details: "Developed TaxCounter, a web-based tax calculation platform designed to simplify income tax calculations for individuals, freelancers, and businesses in Pakistan. The platform features dedicated salary, freelancer, and business tax calculators based on applicable FBR tax slabs, allowing users to estimate tax liabilities, calculate post-tax income, and explore different financial scenarios" },
      { name: "TripsAdora", role: "", links: [{ url: "https://github.com/syed/tripsadora", label: "" }], details: "Developed TripsAdora, a comprehensive travel and tour booking platform designed to connect customers, travel suppliers, and administrators through an integrated digital ecosystem. The platform consists of three dedicated portals: a customer portal for exploring and booking travel services, a supplier portal for managing travel packages and bookings, and an admin portal for centralized management of users, suppliers, listings, and platform operations. Implemented responsive interfaces, booking workflows, role-based access, and API integrations to streamline travel business operations and provide a seamless booking experience." },
    ],
    skills: ["React.js", "Next.js", "TypeScript", "Node.js", "Express", "FastAPI", "Flutter", "Firebase (Auth, Firestore, Cloud Functions)", "MongoDB", "SQL", "REST APIs", "JWT", "RBAC", "Git/GitHub", "CI/CD", "Vercel", "Google Play Console", "App Store Connect", "Agile", "Python", "Dart", "Redux", "Tailwind CSS", "HTML5/CSS3"],
    languages: ["English", "Urdu", "Punjabi", "Saraiki"],
    certificates: [],
    interests: [],
  },
};

// Variants of the dense two-page fixture for the verification matrix:
// sidebar layout, spacious spacing, minimal style.
FIXTURES.elegant = { ...FIXTURES.syed, id: "fixture-elegant", template: "elegant", accent: "#85b9b4", design: { ...FIXTURES.syed.design, spacing: "comfortable", sectionStyle: "line", photoPosition: "sidebar" } };
FIXTURES.spacious = { ...FIXTURES.syed, id: "fixture-spacious", template: "classic", design: { ...FIXTURES.syed.design, spacing: "spacious", sectionStyle: "minimal" } };
FIXTURES.vertical = { ...FIXTURES.syed, id: "fixture-vertical", template: "vertical", accent: "#920b36", design: { ...FIXTURES.syed.design, spacing: "comfortable", sectionStyle: "line", photoPosition: "sidebar" } };
FIXTURES.onepage = { ...FIXTURES.syed, id: "fixture-onepage", template: "classic", experience: FIXTURES.syed.experience.slice(0, 1), education: FIXTURES.syed.education.slice(0, 1), projects: FIXTURES.syed.projects.slice(0, 2), skills: FIXTURES.syed.skills.slice(0, 8), design: { ...FIXTURES.syed.design, spacing: "compact" } };

const resume = FIXTURES[fixtureKey];
if (!resume) { console.error("unknown fixture", fixtureKey); process.exit(1); }

const chrome = execFile(CHROME, ["--headless=new", "--disable-gpu", "--remote-debugging-port=9225", "--window-size=1400,1000", "--no-first-run", "--user-data-dir=/tmp/chrome-print-" + fixtureKey, "about:blank"]);
const get = (p) => new Promise((res, rej) => { http.get({ host: "127.0.0.1", port: 9225, path: p }, (r) => { let d = ""; r.on("data", (c) => (d += c)); r.on("end", () => res(JSON.parse(d))) }).on("error", rej) });
await new Promise((r) => setTimeout(r, 3000));
const targets = await get("/json");
const page = targets.find((t) => t.type === "page") || targets[0];
const ws = new WebSocket(page.webSocketDebuggerUrl);
let id = 0;
const send = (m, p = {}) => new Promise((res, rej) => { const mid = ++id; const h = (msg) => { const j = JSON.parse(msg); if (j.id === mid) { ws.off("message", h); j.error ? rej(new Error(j.error.message)) : res(j.result) } }; ws.on("message", h); ws.send(JSON.stringify({ id: mid, method: m, params: p })) });
await new Promise((r) => ws.on("open", r));
await send("Page.enable");
await send("Runtime.enable");
// Seed storage first, then load the editor.
await send("Page.navigate", { url: BASE });
// Wait for a real document before touching localStorage (about:blank throws).
for (let i = 0; i < 30; i++) {
  await new Promise((r) => setTimeout(r, 400));
  const { result } = await send("Runtime.evaluate", { expression: "document.readyState + '|' + location.pathname", returnByValue: true });
  if (String(result?.value || "").startsWith("complete")) break;
}
const payload = JSON.stringify({ resumes: [resume], activeId: resume.id });
for (let i = 0; i < 10; i++) {
  const { result } = await send("Runtime.evaluate", { expression: "try { localStorage.setItem(\"novexahub-resume-studio-v1\", " + JSON.stringify(payload) + "); localStorage.getItem(\"novexahub-resume-studio-v1\").length } catch (e) { 0 }", returnByValue: true });
  if (result?.value === payload.length) break;
  await new Promise((r) => setTimeout(r, 400));
}
await send("Page.navigate", { url: BASE + "?view=editor" });
// Wait for the live preview sheet to exist.
let ready = false;
for (let i = 0; i < 40 && !ready; i++) {
  await new Promise((r) => setTimeout(r, 500));
  const { result } = await send("Runtime.evaluate", { expression: `!!document.querySelector(".rb-live-preview .rb-resume-sheet")`, returnByValue: true });
  ready = !!result?.value;
}
if (!ready) { console.error("preview never rendered"); chrome.kill(); process.exit(1); }
await new Promise((r) => setTimeout(r, 800));
if (measureMode) {
  await send("Emulation.setEmulatedMedia", { media: "print" });
  await new Promise((r) => setTimeout(r, 600));
  const { result } = await send("Runtime.evaluate", { returnByValue: true, expression: `(() => {
    const sheet = document.querySelector(".rb-live-preview .rb-resume-sheet");
    if (!sheet) return { error: "no sheet" };
    const r = (el) => { const b = el.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), h: Math.round(b.height) } };
    const sheetB = sheet.getBoundingClientRect();
    const probe = { sheetHeight: Math.round(sheetB.height), sheetTop: Math.round(sheetB.top), pageH: Math.round(sheetB.width / 210 * 297), items: [] };
    for (const ch of sheet.children) {
      const cs = getComputedStyle(ch);
      probe["child:" + String(ch.className).slice(0, 40)] = { mb: cs.marginBottom, h: Math.round(ch.getBoundingClientRect().height) };
    }
    const seen = new Set();
    for (const el of sheet.querySelectorAll("*")) {
      const b = el.getBoundingClientRect();
      if (!b.height) continue;
      const cs = getComputedStyle(el);
      const key = el.className + "|" + el.tagName;
      probe.items.push({ tag: el.tagName, cls: String(el.className).slice(0, 70), bottom: Math.round(b.bottom - sheetB.top), h: Math.round(b.height), pos: cs.position, breakInside: cs.breakInside });
    }
    probe.items.sort((a, b2) => b2.bottom - a.bottom);
    probe.items = probe.items.slice(0, 25);
    return probe;
  })()` });
  console.log(JSON.stringify(result?.value, null, 1));
  ws.close(); chrome.kill(); process.exit(0);
}
const pdf = await send("Page.printToPDF", { printBackground: true, preferCSSPageSize: true, marginTop: 0, marginBottom: 0, marginLeft: 0, marginRight: 0, displayHeaderFooter: hdrMode });
fs.writeFileSync(out, Buffer.from(pdf.data, "base64"));
console.log("saved", out);
ws.close();
chrome.kill();
process.exit(0);
