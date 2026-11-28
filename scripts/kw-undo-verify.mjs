import WebSocket from "ws";
const tabs = await (await fetch("http://localhost:9222/json")).json();
const page = tabs.find((t) => t.url.includes("localhost:3000/resume-builder"));
const ws = new WebSocket(page.webSocketDebuggerUrl, { maxPayload: 64*1024*1024 });
await new Promise((r) => ws.on("open", r));
let id = 0; const pend = new Map();
ws.on("message", (m) => { const d = JSON.parse(m); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } });
const ev = async (e) => { const mid = ++id; ws.send(JSON.stringify({ id: mid, method: "Runtime.evaluate", params: { expression: e, returnByValue: true, awaitPromise: true } })); const r = await new Promise((res) => pend.set(mid, res)); return r.result?.result?.value; };
await ev(`(() => { const b=[...document.querySelectorAll("button")].find(x=>/Undo optimization/.test(x.textContent)); if(b) b.click(); })()`);
await new Promise(r => setTimeout(r, 4000));
console.log(await ev(`JSON.stringify({
  cardGone: !document.body.innerText.includes("Resume Optimization Complete"),
  optBtnBack: [...document.querySelectorAll("button")].some(b => /Optimize Entire Resume/.test(b.textContent)),
  summaryRestored: ![...document.querySelectorAll("textarea")].some(t => /Hands-on experience with REST/.test(t.value||"")),
})`));
ws.close();
