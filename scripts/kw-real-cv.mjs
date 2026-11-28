import WebSocket from "ws";
const tabs = await (await fetch("http://localhost:9222/json")).json();
const page = tabs.find((t) => t.url.includes("localhost:3000/resume-builder"));
const ws = new WebSocket(page.webSocketDebuggerUrl, { maxPayload: 64 * 1024 * 1024 });
await new Promise((r) => ws.on("open", r));
let id = 0; const pend = new Map();
ws.on("message", (m) => { const d = JSON.parse(m); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } });
const ev = async (expr) => {
  const mid = ++id;
  ws.send(JSON.stringify({ id: mid, method: "Runtime.evaluate", params: { expression: expr, returnByValue: true, awaitPromise: true } }));
  const r = await new Promise((res) => pend.set(mid, res));
  return r.result?.result?.value;
};
console.log(await ev(`(async () => {
  const arr = JSON.parse(localStorage.getItem("novexahub-resume-studio-v1"));
  return JSON.stringify(arr.map(r => ({ id: r.id, title: r.title, name: r.profile?.fullName, skills: r.skills?.length,
    exp: r.experience?.length, head: r.profile?.headline })));
})()`));
ws.close();
