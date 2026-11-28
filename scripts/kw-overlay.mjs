import WebSocket from "ws";
const tabs = await (await fetch("http://localhost:9222/json")).json();
const page = tabs.find((t) => t.url.includes("localhost:3000/resume-builder"));
const ws = new WebSocket(page.webSocketDebuggerUrl, { maxPayload: 64*1024*1024 });
await new Promise((r) => ws.on("open", r));
let id = 0; const pend = new Map();
ws.on("message", (m) => { const d = JSON.parse(m); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } });
const ev = async (e) => { const mid = ++id; ws.send(JSON.stringify({ id: mid, method: "Runtime.evaluate", params: { expression: e, returnByValue: true, awaitPromise: true } })); const r = await new Promise((res) => pend.set(mid, res)); return r.result?.result?.value; };
// weaken one bullet in stored resume
console.log(await ev(`(() => {
  const key = "novexahub-resume-studio-v1";
  const raw = localStorage.getItem(key);
  if (!raw) return "no stored resume";
  const data = JSON.parse(raw);
  const resume = data.current || data;
  if (resume.experience?.[0]) {
    resume.experience[0].details = "worked on the admin panel\nhelped build features utilizing react\nresponsible for testing in order to ship faster";
    localStorage.setItem(key, JSON.stringify(data));
    return "patched";
  }
  return "no exp: " + Object.keys(resume);
})()`));
await ev(`location.reload(); "x"`);
await new Promise(r => setTimeout(r, 5000));
// expand 09
await ev(`(() => { const h=[...document.querySelectorAll("button")].find(el=>/keyword/i.test(el.textContent)&&el.textContent.length<80); if(h)h.click(); return 1; })()`);
await new Promise(r => setTimeout(r, 500));
console.log("btn:", await ev(`(() => {
  const b = [...document.querySelectorAll("button")].find(b => /Optimize Entire Resume/.test(b.textContent));
  if (!b) { const s=[...document.querySelectorAll("span")].find(s=>/terms identified/.test(s.textContent)); return "NONE — " + (s?s.closest("div").parentElement.textContent.slice(0,300):"no analysis"); }
  b.click(); return "clicked";
})()`));
await new Promise(r => setTimeout(r, 1200));
console.log(await ev(`(() => {
  const ov = [...document.querySelectorAll("h3")].find(h => /review before applying/.test(h.textContent));
  if (!ov) return "NO OVERLAY";
  return ov.closest("div.fixed").innerText.slice(0, 3500);
})()`));
ws.close();
