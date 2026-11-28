import WebSocket from "ws";
const tabs = await (await fetch("http://localhost:9222/json")).json();
const page = tabs.find((t) => t.url.includes("localhost:3000/resume-builder"));
const ws = new WebSocket(page.webSocketDebuggerUrl, { maxPayload: 64*1024*1024 });
await new Promise((r) => ws.on("open", r));
let id = 0; const pend = new Map();
ws.on("message", (m) => { const d = JSON.parse(m); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } });
const ev = async (e) => { const mid = ++id; ws.send(JSON.stringify({ id: mid, method: "Runtime.evaluate", params: { expression: e, returnByValue: true, awaitPromise: true } })); const r = await new Promise((res) => pend.set(mid, res)); return r.result?.result?.value; };
console.log(await ev(`(() => {
  const ov = [...document.querySelectorAll("h3")].find(h => /review before applying/.test(h.textContent));
  if (!ov) return "overlay closed — reopen needed";
  const btn = [...ov.closest("div.fixed").querySelectorAll("button")].find(b => /Apply all/.test(b.textContent));
  btn.click(); return "applied";
})()`));
await new Promise(r => setTimeout(r, 2500));
console.log(await ev(`(() => {
  const c = [...document.querySelectorAll("div")].filter(d => /Resume Optimization Complete/.test(d.textContent) && d.textContent.length < 900).sort((a,b)=>a.textContent.length-b.textContent.length)[0];
  const counts = [...document.querySelectorAll("span")].find(s => /terms identified/.test(s.textContent));
  const exp = [...document.querySelectorAll("textarea")].find(t => /Developed the admin panel/.test(t.value));
  return { card: c ? c.innerText : "NO CARD", counts: counts?.textContent, applied: !!exp };
})()`));
ws.close();
