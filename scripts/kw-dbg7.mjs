import WebSocket from "ws";
const tabs = await (await fetch("http://localhost:9222/json")).json();
const page = tabs.find((t) => t.url.includes("localhost:3000/resume-builder"));
const ws = new WebSocket(page.webSocketDebuggerUrl, { maxPayload: 64*1024*1024 });
await new Promise((r) => ws.on("open", r));
let id = 0; const pend = new Map();
ws.on("message", (m) => { const d = JSON.parse(m); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } });
const ev = async (e) => { const mid = ++id; ws.send(JSON.stringify({ id: mid, method: "Runtime.evaluate", params: { expression: e, returnByValue: true, awaitPromise: true } })); const r = await new Promise((res) => pend.set(mid, res)); return r.result?.result?.value; };
const out = await ev(`(() => {
  const b = [...document.querySelectorAll("button")].find(b => b.textContent.trim() === "＋ CI/CD");
  if (!b) return "chip missing";
  let el = b;
  for (let i=0;i<8;i++){ el = el.parentElement; if (el && el.textContent.includes("terms identified")) break; }
  return el && el.textContent.includes("terms identified") ? el.textContent.slice(0,2200) : "chain: " + b.parentElement.parentElement.textContent.slice(0,400);
})()`);
console.log(typeof out === "string" ? out : JSON.stringify(out));
ws.close();
