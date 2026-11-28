import WebSocket from "ws";
const tabs = await (await fetch("http://localhost:9222/json")).json();
const page = tabs.find((t) => t.url.includes("localhost:3000/resume-builder"));
const ws = new WebSocket(page.webSocketDebuggerUrl, { maxPayload: 64*1024*1024 });
await new Promise((r) => ws.on("open", r));
let id = 0; const pend = new Map();
ws.on("message", (m) => { const d = JSON.parse(m); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } });
const ev = async (e) => { const mid = ++id; ws.send(JSON.stringify({ id: mid, method: "Runtime.evaluate", params: { expression: e, returnByValue: true, awaitPromise: true } })); const r = await new Promise((res) => pend.set(mid, res)); return r.result?.result?.value; };
console.log(await ev(`(() => {
  const key = "novexahub-resume-studio-v1";
  const data = JSON.parse(localStorage.getItem(key) || "[]");
  const resume = Array.isArray(data) ? data[0] : data;
  if (resume?.experience?.[0]) {
    resume.experience[0].details = "worked on the admin panel\\nhelped build features utilizing react\\nresponsible for testing in order to ship faster";
    localStorage.setItem(key, JSON.stringify(data));
    return "patched: " + resume.experience[0].details.slice(0,40);
  }
  return "shape: " + JSON.stringify(Object.keys(resume||{}));
})()`));
await ev(`location.reload(); "x"`);
await new Promise(r => setTimeout(r, 5000));
await ev(`(() => { const h=[...document.querySelectorAll("button")].find(el=>/keyword/i.test(el.textContent)&&el.textContent.length<80); if(h)h.click(); return 1; })()`);
await new Promise(r => setTimeout(r, 500));
const JD = "Full Stack Software Engineer. Requirements: Strong proficiency in React, Node.js and Python. Experience with CI/CD and REST APIs. Required: Kubernetes and Docker. Nice to have: WebRTC experience.";
console.log("jd:", await ev(`(() => {
  const ta = [...document.querySelectorAll("textarea")].find(t => (t.placeholder||"").toLowerCase().includes("paste") || (t.placeholder||"").toLowerCase().includes("job"));
  if (!ta) return "no ta";
  const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, "value").set;
  setter.call(ta, ${JSON.stringify(JD)});
  ta.dispatchEvent(new Event("input", { bubbles: true }));
  const btn=[...document.querySelectorAll("button")].find(b=>/Analyse/.test(b.textContent)); if(btn)btn.click();
  return "set+clicked";
})()`));
await new Promise(r => setTimeout(r, 6000));
console.log("btn:", await ev(`(() => {
  const b = [...document.querySelectorAll("button")].find(b => /Optimize Entire Resume/.test(b.textContent));
  if (!b) return "NONE";
  b.click(); return "clicked";
})()`));
await new Promise(r => setTimeout(r, 1200));
console.log(await ev(`(() => {
  const ov = [...document.querySelectorAll("h3")].find(h => /review before applying/.test(h.textContent));
  if (!ov) return "NO OVERLAY";
  return ov.closest("div.fixed").innerText.slice(0, 3600);
})()`));
ws.close();
