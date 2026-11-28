import WebSocket from "ws";
const tabs = await (await fetch("http://localhost:9222/json")).json();
const page = tabs.find((t) => t.url.includes("localhost:3000/resume-builder"));
const ws = new WebSocket(page.webSocketDebuggerUrl, { maxPayload: 64*1024*1024 });
await new Promise((r) => ws.on("open", r));
let id = 0; const pend = new Map();
ws.on("message", (m) => { const d = JSON.parse(m); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } });
const ev = async (e) => { const mid = ++id; ws.send(JSON.stringify({ id: mid, method: "Runtime.evaluate", params: { expression: e, returnByValue: true, awaitPromise: true } })); const r = await new Promise((res) => pend.set(mid, res)); return r.result?.result?.value; };
console.log(await ev(`(() => {
  const ta = [...document.querySelectorAll("textarea")].find(t => /Full Stack Software Engineer/.test(t.value));
  const near = ta ? ta.closest("div").parentElement : null;
  const btns = near ? [...near.querySelectorAll("button")].map(b=>b.textContent.trim().slice(0,45)) : [];
  const all = [...document.querySelectorAll("button")].map(b=>b.textContent.trim()).filter(t=>/analy|match|keyword/i.test(t));
  return { found: !!ta, val: ta?.value?.slice(0,50), btns, all };
})()`));
ws.close();
