import WebSocket from "ws";
const tabs = await (await fetch("http://localhost:9222/json")).json();
const page = tabs.find((t) => t.url.includes("localhost:3000/resume-builder"));
const ws = new WebSocket(page.webSocketDebuggerUrl, { maxPayload: 64*1024*1024 });
await new Promise((r) => ws.on("open", r));
let id = 0; const pend = new Map();
ws.on("message", (m) => { const d = JSON.parse(m); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } });
const ev = async (e) => { const mid = ++id; ws.send(JSON.stringify({ id: mid, method: "Runtime.evaluate", params: { expression: e, returnByValue: true, awaitPromise: true } })); const r = await new Promise((res) => pend.set(mid, res)); return r.result?.result?.value; };
console.log(await ev(`(() => {
  const text = document.body.innerText;
  const kwIdx = text.indexOf("Terms identified");
  return {
    url: location.href,
    hasPanel: text.includes("Keywords") || text.includes("job description"),
    counts: kwIdx >= 0 ? text.slice(kwIdx, kwIdx + 80) : "none",
    optBtn: !!document.querySelector("button:not([disabled])") && [...document.querySelectorAll("button")].filter(b=>/Optimize/.test(b.textContent)).map(b=>b.textContent.slice(0,50)),
    textareas: [...document.querySelectorAll("textarea")].length,
  };
})()`));
ws.close();
