// Multi-screen mobile audit — headless Chrome at 390x844.
// Captures top/mid/bottom of each route and reports horizontal overflow.
import { execFile } from "node:child_process";
import http from "node:http";
import fs from "node:fs";
import WebSocket from "ws";

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const W = 390, H = 844, PORT = 9320;
const BASE = "http://localhost:3000";

const chrome = execFile(CHROME, ["--headless=new", "--disable-gpu", `--remote-debugging-port=${PORT}`, `--window-size=${W},${H}`, "--no-first-run", "--user-data-dir=/tmp/chrome-audit", "about:blank"]);
const get = (p) => new Promise((res, rej) => { http.get({ host: "127.0.0.1", port: PORT, path: p }, (r) => { let d = ""; r.on("data", (c) => (d += c)); r.on("end", () => res(JSON.parse(d))) }).on("error", rej) });
await new Promise((r) => setTimeout(r, 3500));
const targets = await get("/json");
const page = targets.find((t) => t.type === "page") || targets[0];
const ws = new WebSocket(page.webSocketDebuggerUrl);
let id = 0;
const send = (m, p = {}) => new Promise((res, rej) => { const mid = ++id; const h = (msg) => { const j = JSON.parse(msg); if (j.id === mid) { ws.off("message", h); j.error ? rej(new Error(j.error.message)) : res(j.result) } }; ws.on("message", h); ws.send(JSON.stringify({ id: mid, method: m, params: p })) });
await new Promise((r) => ws.on("open", r));
await send("Page.enable");
await send("Runtime.enable");
await send("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: 2, mobile: true });
await send("Emulation.setTouchEmulationEnabled", { enabled: true });
const evl = (expression) => send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true }).then((r) => r.result?.value);
const nav = async (url, wait = 4500) => { await send("Page.navigate", { url }); await new Promise((r) => setTimeout(r, wait)); };
const shot = async (name) => { const { data } = await send("Page.captureScreenshot", { format: "png" }); fs.writeFileSync(`/tmp/audit-${name}.png`, Buffer.from(data, "base64")); };
const overflow = async () => evl("JSON.stringify({sw:document.documentElement.scrollWidth,cw:document.documentElement.clientWidth})");

// Resolve real slugs from listing pages first.
await nav(`${BASE}/blogs`);
const blogHref = await evl("document.querySelector('a[href^=\"/blogs/\"]')?.href || ''");
console.log("blog:", blogHref);
await nav(`${BASE}/`);
const projHref = await evl("[...document.querySelectorAll('a[href^=\"/projects/\"]')][0]?.href || ''");
console.log("project:", projHref);

const screens = [
  ["home", `${BASE}/`],
  ["rb-landing", `${BASE}/resume-builder`],
  ["rb-dashboard", `${BASE}/resume-builder?view=dashboard`],
  ["rb-editor", `${BASE}/resume-builder?view=editor`],
  ["rb-templates", `${BASE}/resume-builder?view=templates`],
  ["blogs", `${BASE}/blogs`],
  ["blog-post", blogHref || `${BASE}/blogs`],
  ["blog-submit", `${BASE}/blogs/submit`],
  ["project", projHref || `${BASE}/`],
  ["explore", `${BASE}/explore`],
  ["contact", `${BASE}/contact`],
];

for (const [name, url] of screens) {
  await nav(url);
  await shot(`${name}-top`);
  await evl("window.scrollTo(0, document.documentElement.scrollHeight/2); new Promise(r=>setTimeout(r,500))");
  await shot(`${name}-mid`);
  await evl("window.scrollTo(0, document.documentElement.scrollHeight); new Promise(r=>setTimeout(r,500))");
  await shot(`${name}-bot`);
  console.log(name, await overflow());
}
chrome.kill();
