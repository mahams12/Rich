// Mobile viewport screenshot probe — headless Chrome at 390x844.
// Usage: node scripts/mobile-shot.mjs <outPrefix> [fixtureKey] [width]
import { execFile } from "node:child_process";
import http from "node:http";
import WebSocket from "ws";

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const args = process.argv.slice(2);
const [out, fixtureKey = "syed", W = 390] = args;
const BASE = "http://localhost:3000/resume-builder";

const FIXTURES_SOURCE = await import("node:fs").then((fs) => fs.readFileSync(new URL("./print-resume-fixture.mjs", import.meta.url), "utf8"));
const fixMatch = FIXTURES_SOURCE.match(/const FIXTURES = \{[\s\S]*?const resume = FIXTURES/);
const photo = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==";
const FIXTURES = new Function("photo", `${fixMatch[0].replace(/const resume = FIXTURES$/, "return FIXTURES")}`)(photo);
const resume = FIXTURES[fixtureKey];

const PORT = 9231 + Math.floor(Math.random() * 50);
const chrome = execFile(CHROME, ["--headless=new", "--disable-gpu", `--remote-debugging-port=${PORT}`, `--window-size=${W},844`, "--no-first-run", `--user-data-dir=/tmp/chrome-mobile-${fixtureKey}-${W}`, "about:blank"]);
const get = (p) => new Promise((res, rej) => { http.get({ host: "127.0.0.1", port: PORT, path: p }, (r) => { let d = ""; r.on("data", (c) => (d += c)); r.on("end", () => res(JSON.parse(d))) }).on("error", rej) });
await new Promise((r) => setTimeout(r, 3000));
const targets = await get("/json");
const page = targets.find((t) => t.type === "page") || targets[0];
const ws = new WebSocket(page.webSocketDebuggerUrl);
let id = 0;
const send = (m, p = {}) => new Promise((res, rej) => { const mid = ++id; const h = (msg) => { const j = JSON.parse(msg); if (j.id === mid) { ws.off("message", h); j.error ? rej(new Error(j.error.message)) : res(j.result) } }; ws.on("message", h); ws.send(JSON.stringify({ id: mid, method: m, params: p })) });
await new Promise((r) => ws.on("open", r));
await send("Page.enable");
await send("Runtime.enable");
await send("Emulation.setDeviceMetricsOverride", { width: Number(W), height: 844, deviceScaleFactor: 2, mobile: true });
await send("Emulation.setTouchEmulationEnabled", { enabled: true });
await send("Page.navigate", { url: BASE });
await new Promise((r) => setTimeout(r, 2500));
const payload = JSON.stringify({ resumes: [resume], activeId: resume.id });
await send("Runtime.evaluate", { expression: "try { localStorage.setItem(\"novexahub-resume-studio-v1\", " + JSON.stringify(payload) + "); 1 } catch(e){0}", returnByValue: true });
await send("Page.navigate", { url: BASE + "?view=editor" });
await new Promise((r) => setTimeout(r, 4500));

const { writeFileSync } = await import("node:fs");
const evl = (expression) => send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
async function shot(name) {
  const { data } = await send("Page.captureScreenshot", { format: "png" });
  writeFileSync(`${out}-${name}.png`, Buffer.from(data, "base64"));
  console.log("wrote", `${out}-${name}.png`);
}

await shot("top");
await evl("const p=document.querySelector('.rb-panel-body'); p.scrollTop=900; new Promise(r=>setTimeout(r,500))");
await shot("fields");
const { result: sc } = await evl("const p=document.querySelector('.rb-panel-body'); p.scrollTop=99999; new Promise(r=>setTimeout(r,600)).then(()=>p.scrollTop)");
console.log("scrollTop after max:", sc.value);
await shot("bottom");

// Open the full-screen preview via the peek bar.
await evl("document.querySelector('.rb-mobile-peek')?.click(); new Promise(r=>setTimeout(r,700))");
await shot("sheet");
// Open the template dock inside the sheet.
await evl("[...document.querySelectorAll('.rb-mobile-sheet-head button')].find(b=>/Designs|Selected|Elegant|Modern|Vertical|Professional|Mono|Classic|Edge|Bold|Sleek|Prime|Metro|Avant|Grid|Lumen|Craft/.test(b.textContent))?.click(); new Promise(r=>setTimeout(r,700))");
await shot("sheet-dock");

const { result: ov } = await evl("JSON.stringify({sw:document.documentElement.scrollWidth,cw:document.documentElement.clientWidth})");
console.log("overflow check:", ov.value);
chrome.kill();
