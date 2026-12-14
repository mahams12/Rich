// Screenshot probe for the home page blog showcase.
// Usage: node scripts/blog-showcase-shot.mjs <width> <outPrefix>
import { execFile } from "node:child_process";
import http from "node:http";
import fs from "node:fs";
import WebSocket from "ws";

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const [W = "1440", out = "/tmp/bs"] = process.argv.slice(2);
const mobile = Number(W) < 700;
const H = mobile ? 844 : 900;
const PORT = 9400 + Math.floor(Math.random() * 80);
const chrome = execFile(CHROME, ["--headless=new", "--disable-gpu", `--remote-debugging-port=${PORT}`, `--window-size=${W},${H}`, "--no-first-run", `--user-data-dir=/tmp/chrome-bs-${W}-${PORT}`, "about:blank"]);
const get = (p) => new Promise((res, rej) => { http.get({ host: "127.0.0.1", port: PORT, path: p }, (r) => { let d = ""; r.on("data", (c) => (d += c)); r.on("end", () => res(JSON.parse(d))) }).on("error", rej) });
await new Promise((r) => setTimeout(r, 3500));
try {
  const page = (await get("/json")).find((t) => t.type === "page");
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  let id = 0;
  const send = (m, p = {}) => new Promise((res, rej) => { const mid = ++id; const h = (msg) => { const j = JSON.parse(msg); if (j.id === mid) { ws.off("message", h); j.error ? rej(new Error(j.error.message)) : res(j.result) } }; ws.on("message", h); ws.send(JSON.stringify({ id: mid, method: m, params: p })) });
  await new Promise((r) => ws.on("open", r));
  await send("Page.enable"); await send("Runtime.enable");
  const errors = [];
  ws.on("message", (msg) => { const j = JSON.parse(msg); if (j.method === "Runtime.exceptionThrown") errors.push(j.params.exceptionDetails.exception?.description || j.params.exceptionDetails.text); if (j.method === "Runtime.consoleAPICalled" && j.params.type === "error") errors.push(j.params.args.map((a) => a.value || a.description).join(" ").slice(0, 300)); });
  await send("Emulation.setDeviceMetricsOverride", { width: Number(W), height: H, deviceScaleFactor: 2, mobile });
  const evl = (expression) => send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true }).then((r) => r.result?.value);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const shot = async (name) => { const { data } = await send("Page.captureScreenshot", { format: "png" }); fs.writeFileSync(`${out}-${name}.png`, Buffer.from(data, "base64")); console.log("wrote", `${out}-${name}.png`); };
  await send("Page.navigate", { url: "http://localhost:3000/" });
  await wait(6000);
  await evl("localStorage.setItem('nx_probe','1'); [...document.querySelectorAll('button')].find(b=>/Reject all/.test(b.textContent))?.click()");
  const scrollOnce = (sel) => evl(`(()=>{const r=document.querySelector('${sel}').getBoundingClientRect(); window.scrollTo({top: window.scrollY + r.top - 84, behavior:'instant'});})(); new Promise(r=>setTimeout(r,800))`);
  const scrollTo = async (sel) => { await scrollOnce(sel); await scrollOnce(sel); };
  const title = () => evl("document.querySelector('.bb-page:not(.bb-flip) h3')?.textContent");
  const cards = () => evl("JSON.stringify([...document.querySelectorAll('.bb-card h3')].map(h=>h.textContent.slice(0,40)))");
  await scrollTo("#blog");
  console.log("book:", await title()); console.log("cards:", await cards());
  await shot("a");
  if (mobile) { await scrollTo(".bb-scene"); await shot("b"); await scrollTo(".bb-card"); await shot("c"); await evl("document.querySelector('.bb-chip').scrollIntoView({block:'end',behavior:'instant'}); new Promise(r=>setTimeout(r,600))"); await shot("d"); await scrollTo("#blog"); }
  await wait(5600);
  console.log("book after rotate:", await title());
  await evl("document.querySelector('.bb-tab').click(); new Promise(r=>setTimeout(r,1300))");
  console.log("featured mode cards:", await cards(), "| tab:", await evl("document.querySelector('.bb-tab').textContent"));
  if (mobile) await scrollTo(".bb-scene");
  if (!mobile) await scrollTo("#blog");
  await shot("featured");
  await evl("[...document.querySelectorAll('.bb-chip')].find(b=>/SaaS/.test(b.textContent)).click(); new Promise(r=>setTimeout(r,1300))");
  console.log("saas book:", await title()); console.log("saas cards:", await cards());
  await shot("saas");
  await evl("document.querySelector('[aria-label=\"Next article\"]').click(); new Promise(r=>setTimeout(r,350))");
  await shot("flip");
  console.log("overflow:", await evl("JSON.stringify({sw:document.documentElement.scrollWidth,cw:document.documentElement.clientWidth})"));
  console.log("broken imgs:", await evl("JSON.stringify([...document.querySelectorAll('#blog img')].filter(i=>i.complete&&!i.naturalWidth).map(i=>i.src))"));
  console.log("errors:", JSON.stringify(errors.slice(0, 5)));
} finally { chrome.kill(); }
