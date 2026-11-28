import { execFile } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import WebSocket from "ws";

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const URL_ = "http://localhost:3000/resume-builder?view=editor";
const OUT = "/tmp/rb-print-spacing.pdf";

const chrome = execFile(CHROME, [
  "--headless=new", "--disable-gpu", "--remote-debugging-port=9223",
  "--window-size=1400,1000", "--no-first-run", "--user-data-dir=/tmp/chrome-print-prof",
  "about:blank",
]);

const get = (p) => new Promise((res, rej) => { http.get({ host: "127.0.0.1", port: 9223, path: p }, (r) => { let d = ""; r.on("data", (c) => (d += c)); r.on("end", () => res(JSON.parse(d))); }).on("error", rej); });

await new Promise((r) => setTimeout(r, 3500));
const targets = await get("/json");
const page = targets.find((t) => t.type === "page") || targets[0];
const ws = new WebSocket(page.webSocketDebuggerUrl);
let id = 0;
const send = (m, p = {}) => new Promise((res, rej) => {
  const mid = ++id;
  const h = (msg) => { const j = JSON.parse(msg); if (j.id === mid) { ws.off("message", h); j.error ? rej(new Error(j.error.message)) : res(j.result); } };
  ws.on("message", h);
  ws.send(JSON.stringify({ id: mid, method: m, params: p }));
});
await new Promise((r) => ws.on("open", r));
await send("Runtime.enable");
await send("Page.enable");

const ev = async (expression) => (await send("Runtime.evaluate", { returnByValue: true, expression, awaitPromise: true })).result?.value;

// Seed a chrono resume long enough to span two pages.
const resume = {
  id: "spacing-test", title: "Spacing test", template: "vertical", accent: "#c45c3a",
  design: { photoPosition: "header", showPhoto: false, font: "sans", spacing: "normal", photoShape: "circle", sectionStyle: "line" },
  sectionOrder: ["profile", "experience", "education", "projects", "skills", "certificates", "interests", "languages", "achievements"],
  profile: { fullName: "Test User", headline: "Engineer", email: "t@t.co", phone: "123", location: "City", website: "", linkedin: "", github: "", summary: "Summary text.", photo: "" },
  experience: Array.from({ length: 5 }, (_, i) => ({ role: "Role " + (i + 1), company: "Company " + (i + 1), location: "City", start: "2020", end: "2021", details: "Did things one.\nDid things two.\nDid things three." })),
  education: Array.from({ length: 2 }, (_, i) => ({ degree: "Degree " + (i + 1), school: "School " + (i + 1), location: "City", start: "2016", end: "2020", details: "Details." })),
  projects: Array.from({ length: 9 }, (_, i) => ({ name: "Project " + (i + 1), role: "Dev", link: "link-" + i, details: "Built a thing with a somewhat longer description to fill space." })),
  skills: ["React", "Node", "TypeScript", "GraphQL", "Docker", "Kubernetes"],
  languages: ["English"], certificates: [], interests: [], achievements: [], keywords: [],
};
await send("Page.navigate", { url: URL_ });
await new Promise((r) => setTimeout(r, 2000));
await ev(`localStorage.setItem("novexahub-resume-studio-v1", ${JSON.stringify(JSON.stringify([resume]))})`);
await send("Page.navigate", { url: URL_ });
for (let i = 0; i < 40; i++) { await new Promise((r) => setTimeout(r, 500)); if (await ev(`!!document.querySelector(".rb-live-preview .rb-resume-sheet")`)) break; }
await new Promise((r) => setTimeout(r, 1200));

const pdf = await send("Page.printToPDF", { printBackground: true, preferCSSPageSize: true });
fs.writeFileSync(OUT, Buffer.from(pdf.data, "base64"));
console.log("saved", OUT, pdf.data.length);
ws.close(); chrome.kill(); process.exit(0);
