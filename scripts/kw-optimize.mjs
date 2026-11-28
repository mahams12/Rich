// End-to-end check for the whole-resume JD optimization flow.
// Usage: node scripts/kw-optimize.mjs   (Chrome on :9222, app on :3000)
import WebSocket from "ws";

const JD = `Full Stack Developer

Requirements:
- Strong proficiency in React, Node.js and Python
- Experience with CI/CD and REST APIs
- Required: Kubernetes and Docker

Nice to have:
- WebRTC experience`;

const list = await (await fetch("http://localhost:9222/json/list")).json();
const page = list.find((t) => t.url.includes("resume-builder"));
const ws = new WebSocket(page.webSocketDebuggerUrl, { maxPayload: 64 * 1024 * 1024 });
await new Promise((r) => ws.once("open", r));
let id = 0; const pend = new Map();
ws.on("message", (m) => { const d = JSON.parse(m); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } });
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => (await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true })).result?.result?.value;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

for (let i = 0; i < 30; i++) {
  if (await ev(`!!document.querySelector('#rb-job-description')`)) break;
  await sleep(500);
}
await ev(`(() => {
  const d = [...document.querySelectorAll("details.rs-acc")].find((x) => x.querySelector("summary")?.textContent.includes("09"));
  if (d) d.open = true;
  const ta = document.querySelector("#rb-job-description");
  const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, "value").set;
  setter.call(ta, ${JSON.stringify(JD)});
  ta.dispatchEvent(new Event("input", { bubbles: true }));
  return true;
})()`);

let clicked = false;
for (let i = 0; i < 40; i++) {
  clicked = await ev(`(() => {
    const b = [...document.querySelectorAll("button")].find((x) => x.textContent.includes("Optimize Entire Resume"));
    if (b && !b.disabled) { b.click(); return true; }
    return false;
  })()`);
  if (clicked) break;
  await sleep(500);
}
if (!clicked) { console.log("FAIL: optimize button never enabled"); process.exit(1); }
await sleep(800);

const review = await ev(`(() => {
  const overlay = document.querySelector(".fixed.inset-0");
  if (!overlay) return null;
  return {
    sub: overlay.querySelector("p")?.textContent,
    cards: overlay.querySelectorAll("label").length,
    cardText: [...overlay.querySelectorAll("label")].map((l) => l.textContent.slice(0, 140)),
  };
})()`);
console.log("REVIEW:", JSON.stringify(review, null, 1));

// Apply all → read ground truth from the FORM FIELDS (not preview sheets).
await ev(`(() => {
  const overlay = document.querySelector(".fixed.inset-0");
  [...overlay.querySelectorAll("button")].find((x) => x.textContent.trim() === "Apply all changes")?.click();
  return true;
})()`);
await sleep(900);

const after = await ev(`(() => {
  const summaryTa = [...document.querySelectorAll("textarea")].find(t => (t.placeholder||"").includes("2–4 line"));
  const skillsTa = [...document.querySelectorAll("textarea")].find(t => (t.placeholder||"").includes("React, JavaScript"));
  return {
    summary: summaryTa?.value || "none",
    skills: skillsTa?.value || "none",
    toast: document.body.textContent.match(/Resume optimized[^.]*/) || "",
    undoBtn: !!([...document.querySelectorAll("button")].find(x=>x.textContent.includes("Undo optimization"))),
  };
})()`);
console.log("AFTER:", JSON.stringify(after, null, 1));

// Undo → verify restore.
await ev(`(() => { [...document.querySelectorAll("button")].find(x=>x.textContent.includes("Undo optimization"))?.click(); return true; })()`);
await sleep(700);
const restored = await ev(`(() => {
  const summaryTa = [...document.querySelectorAll("textarea")].find(t => (t.placeholder||"").includes("2–4 line"));
  const skillsTa = [...document.querySelectorAll("textarea")].find(t => (t.placeholder||"").includes("React, JavaScript"));
  return { summary: summaryTa?.value?.slice(0,120) || "none", skills: skillsTa?.value || "none" };
})()`);
console.log("RESTORED:", JSON.stringify(restored, null, 1));
ws.close();
