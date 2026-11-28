import WebSocket from "ws";
const tabs = await (await fetch("http://localhost:9222/json")).json();
const page = tabs.find((t) => t.url.includes("localhost:3000/resume-builder"));
const ws = new WebSocket(page.webSocketDebuggerUrl, { maxPayload: 64*1024*1024 });
await new Promise((r) => ws.on("open", r));
let id = 0; const pend = new Map();
ws.on("message", (m) => { const d = JSON.parse(m); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } });
const ev = async (e) => { const mid = ++id; ws.send(JSON.stringify({ id: mid, method: "Runtime.evaluate", params: { expression: e, returnByValue: true, awaitPromise: true } })); const r = await new Promise((res) => pend.set(mid, res)); return r.result?.result?.value; };
// expand section 09
console.log(await ev(`(() => {
  const h = [...document.querySelectorAll("button, summary, [role=button]")].find(el => /Job description|keyword/i.test(el.textContent) && el.textContent.length < 80);
  if (h) { h.click(); return "clicked: " + h.textContent.trim().slice(0,60); }
  return "no header";
})()`));
await new Promise(r => setTimeout(r, 800));
const JD = "Full Stack Software Engineer. Requirements: Strong proficiency in React, Node.js and Python. Experience with CI/CD and REST APIs. Required: Kubernetes and Docker. Nice to have: WebRTC experience.";
console.log("jd:", await ev(`(() => {
  const ta = [...document.querySelectorAll("textarea")].find(t => (t.placeholder||"").toLowerCase().includes("paste") || (t.placeholder||"").toLowerCase().includes("job"));
  if (!ta) return "no ta; placeholders: " + [...document.querySelectorAll("textarea")].map(t=>t.placeholder).join(" | ");
  const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, "value").set;
  setter.call(ta, ${JSON.stringify(JD)});
  ta.dispatchEvent(new Event("input", { bubbles: true }));
  return "set";
})()`));
await new Promise(r => setTimeout(r, 6000));
console.log(await ev(`(() => {
  const t = document.body.innerText;
  const i = t.indexOf("Terms identified");
  return i>=0 ? t.slice(i, i+120) : "not analyzed yet";
})()`));
console.log("opt btn:", await ev(`(() => {
  const b = [...document.querySelectorAll("button")].find(b => /Optimize Entire Resume/.test(b.textContent));
  if (!b) return "NONE";
  b.click(); return "clicked";
})()`));
await new Promise(r => setTimeout(r, 1200));
console.log(await ev(`(() => {
  const ov = [...document.querySelectorAll("h3")].find(h => /review before applying/.test(h.textContent));
  if (!ov) return "NO OVERLAY";
  return ov.closest("div.fixed").innerText.slice(0, 3200);
})()`));
ws.close();
