import WebSocket from "ws";
const tabs = await (await fetch("http://localhost:9222/json")).json();
const page = tabs.find((t) => t.url.includes("localhost:3000/resume-builder"));
const ws = new WebSocket(page.webSocketDebuggerUrl, { maxPayload: 64*1024*1024 });
await new Promise((r) => ws.on("open", r));
let id = 0; const pend = new Map();
ws.on("message", (m) => { const d = JSON.parse(m); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } });
const ev = async (e) => { const mid = ++id; ws.send(JSON.stringify({ id: mid, method: "Runtime.evaluate", params: { expression: e, returnByValue: true, awaitPromise: true } })); const r = await new Promise((res) => pend.set(mid, res)); return r.result?.result?.value; };
console.log(await ev(`(() => {
  const counts = [...document.querySelectorAll("span")].find(s => /terms identified/.test(s.textContent));
  const card = [...document.querySelectorAll("p")].find(p => /Resume Optimization Complete/.test(p.textContent));
  const line = card?.closest("div.rounded-xl")?.querySelectorAll("p")[1]?.textContent;
  const optBtns = [...document.querySelectorAll("button")].filter(b=>/Optimize Entire|no further/.test(b.textContent)).map(b=>b.textContent.slice(0,60));
  const completion = document.body.innerText.includes("no further improvements");
  return { counts: counts?.textContent, cardLine: line, completion, optBtns };
})()`));
ws.close();
