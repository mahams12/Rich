import WebSocket from "ws";
const tabs = await (await fetch("http://localhost:9222/json")).json();
const page = tabs.find((t) => t.url.includes("localhost:3000/resume-builder"));
const ws = new WebSocket(page.webSocketDebuggerUrl, { maxPayload: 64*1024*1024 });
await new Promise((r) => ws.on("open", r));
let id = 0; const pend = new Map();
ws.on("message", (m) => { const d = JSON.parse(m); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } });
const ev = async (e) => { const mid = ++id; ws.send(JSON.stringify({ id: mid, method: "Runtime.evaluate", params: { expression: e, returnByValue: true, awaitPromise: true } })); const r = await new Promise((res) => pend.set(mid, res)); return r.result?.result?.value; };
console.log(await ev(`(() => {
  const t = document.body.innerText;
  const i = t.indexOf("Terms identified");
  const j = t.indexOf("Improve the writing");
  const k = t.indexOf("no further improvements");
  return { counts: i>=0 ? t.slice(i,i+70) : "none", improveBlock: j>=0 ? t.slice(j,j+220) : "none", completion: k>=0 ? t.slice(k-80,k+220) : "none" };
})()`));
ws.close();
