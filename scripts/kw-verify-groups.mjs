import WebSocket from "ws";
const tabs = await (await fetch("http://localhost:9222/json")).json();
const page = tabs.find((t) => t.url.includes("localhost:3000/resume-builder"));
const ws = new WebSocket(page.webSocketDebuggerUrl, { maxPayload: 64*1024*1024 });
await new Promise((r) => ws.on("open", r));
let id = 0; const pend = new Map();
ws.on("message", (m) => { const d = JSON.parse(m); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } });
const ev = async (e) => { const mid = ++id; ws.send(JSON.stringify({ id: mid, method: "Runtime.evaluate", params: { expression: e, returnByValue: true, awaitPromise: true } })); const r = await new Promise((res) => pend.set(mid, res)); return r.result?.result?.value; };
console.log(await ev(`(async () => {
  // Click the "09 Keywords" section header
  const all = [...document.querySelectorAll("button,div,section,header")];
  const head = all.find(b => b.textContent.replace(/\\s+/g," ").trim().match(/^09\\s+Keywords/) || (b.textContent.trim().startsWith("09") && /Keywords/.test(b.textContent) && b.textContent.length < 80));
  if (head) head.click();
  await new Promise(r => setTimeout(r, 700));
  if (!document.body.innerText.includes("Keywords in your resume")) {
    // fallback: click element containing just "Keywords"
    const k = [...document.querySelectorAll("*")].find(e => e.children.length && e.textContent.trim() === "Keywords");
    if (k) k.click();
    await new Promise(r => setTimeout(r, 700));
  }
  const kw = [...document.querySelectorAll("span")].find(e => /Keywords in your resume ·/.test(e.textContent));
  const root = kw ? kw.closest("div").parentElement : null;
  const subHeads = root ? [...root.querySelectorAll("div")].filter(d => /· \\d+$/.test(d.textContent.trim()) && d.children.length === 0).map(d => d.textContent.trim()) : [];
  const chips = root ? [...root.querySelectorAll("span.rounded-full,button.rounded-full")].map(c => c.textContent.trim()).filter(Boolean) : [];
  return JSON.stringify({ opened: !!kw, header: kw?.textContent.trim(), subHeads, chips });
})()`));
ws.close();
