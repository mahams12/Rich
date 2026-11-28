import WebSocket from "ws";
const tabs = await (await fetch("http://localhost:9222/json")).json();
const page = tabs.find((t) => t.url.includes("localhost:3000/resume-builder"));
const ws = new WebSocket(page.webSocketDebuggerUrl, { maxPayload: 64*1024*1024 });
await new Promise((r) => ws.on("open", r));
let id = 0; const pend = new Map();
ws.on("message", (m) => { const d = JSON.parse(m); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } });
const ev = async (e) => { const mid = ++id; ws.send(JSON.stringify({ id: mid, method: "Runtime.evaluate", params: { expression: e, returnByValue: true, awaitPromise: true } })); const r = await new Promise((res) => pend.set(mid, res)); return r.result?.result?.value; };
await ev(`location.href = "/resume-builder?view=editor"`); await new Promise(r=>setTimeout(r,6000));
// open panel 09 + paste JD
await ev(`(async () => {
  const h = [...document.querySelectorAll("button,div")].find(b => b.textContent.trim().startsWith("09") && /Keywords/.test(b.textContent) && b.textContent.length < 80);
  if (h) h.click(); await new Promise(r=>setTimeout(r,500));
  const ta = document.querySelector("#rb-job-description");
  const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype,"value").set;
  setter.call(ta, "Full Stack Software Engineer\\n\\nRequirements:\\n- Strong proficiency in React, Node.js and Python\\n- Experience with CI/CD and REST APIs\\n- Required: Kubernetes and Docker\\n\\nNice to have:\\n- WebRTC experience\\n- Enjoy building scalable applications and improve system performance reliability");
  ta.dispatchEvent(new Event("input",{bubbles:true}));
})()`);
await new Promise(r=>setTimeout(r,4500));
console.log("PRE :", await ev(`[...document.querySelectorAll("span")].find(e=>/terms identified/.test(e.textContent))?.textContent.trim()`));
await ev(`(async () => { const b=[...document.querySelectorAll("button")].find(x=>/Optimize Entire Resume/.test(x.textContent)); if(b) b.click(); await new Promise(r=>setTimeout(r,700)); const a=[...document.querySelectorAll("button")].find(x=>/Apply all changes/.test(x.textContent)); if(a) a.click(); })()`);
await new Promise(r=>setTimeout(r,5000));
console.log("POST:", await ev(`JSON.stringify({
  counts: [...document.querySelectorAll("span")].find(e=>/terms identified/.test(e.textContent))?.textContent.trim(),
  card: [...document.querySelectorAll("p")].find(p=>/Resume Optimization Complete/.test(p.textContent))?.parentElement?.innerText?.slice(0,700),
  completion: [...document.querySelectorAll("p")].find(p=>/nothing left to incorporate/.test(p.textContent))?.parentElement?.innerText?.slice(0,300),
  optBtn: [...document.querySelectorAll("button")].some(b=>/Optimize Entire Resume/.test(b.textContent)),
})`));
ws.close();
