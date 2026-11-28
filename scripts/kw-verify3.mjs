import WebSocket from "ws";
const tabs = await (await fetch("http://localhost:9222/json")).json();
const page = tabs.find((t) => t.url.includes("localhost:3000/resume-builder"));
const ws = new WebSocket(page.webSocketDebuggerUrl, { maxPayload: 64*1024*1024 });
await new Promise((r) => ws.on("open", r));
let id = 0; const pend = new Map();
ws.on("message", (m) => { const d = JSON.parse(m); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } });
const ev = async (e) => { const mid = ++id; ws.send(JSON.stringify({ id: mid, method: "Runtime.evaluate", params: { expression: e, returnByValue: true, awaitPromise: true } })); const r = await new Promise((res) => pend.set(mid, res)); if (r.result?.exceptionDetails) return "EXC: " + JSON.stringify(r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text); return r.result?.result?.value; };
await ev(`location.href = "http://localhost:3000/resume-builder?view=editor"; "nav"`);
await new Promise(r => setTimeout(r, 4000));

const JD = "Full Stack Software Engineer. Requirements: Strong proficiency in React, Node.js and Python. Experience with CI/CD and REST APIs. Required: Kubernetes and Docker. Nice to have: WebRTC experience.";
await ev(`(() => {
  const ta = [...document.querySelectorAll("textarea")].find(t => (t.placeholder||"").toLowerCase().includes("job description") || (t.placeholder||"").toLowerCase().includes("paste"));
  if (!ta) return "no ta";
  const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, "value").set;
  setter.call(ta, ${JSON.stringify(JD)});
  ta.dispatchEvent(new Event("input", { bubbles: true }));
  return "set";
})()`).then(r => console.log("jd:", r));
await new Promise(r => setTimeout(r, 4500));

// open the overlay
console.log("optimize btn:", await ev(`(() => {
  const b = [...document.querySelectorAll("button")].find(b => /Optimize Entire Resume/.test(b.textContent));
  if (!b) return "NONE";
  b.click(); return "clicked";
})()`));
await new Promise(r => setTimeout(r, 1200));
console.log(await ev(`(() => {
  const ov = [...document.querySelectorAll("h3")].find(h => /review before applying/.test(h.textContent));
  if (!ov) return "NO OVERLAY";
  const root = ov.closest("div").parentElement.parentElement;
  return root.innerText.slice(0, 2600);
})()`));
ws.close();
