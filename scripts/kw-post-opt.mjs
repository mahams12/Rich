import WebSocket from "ws";
const tabs = await (await fetch("http://localhost:9222/json")).json();
const page = tabs.find((t) => t.url.includes("localhost:3000/resume-builder"));
const ws = new WebSocket(page.webSocketDebuggerUrl, { maxPayload: 64*1024*1024 });
await new Promise((r) => ws.on("open", r));
let id = 0; const pend = new Map();
ws.on("message", (m) => { const d = JSON.parse(m); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } });
const ev = async (e) => { const mid = ++id; ws.send(JSON.stringify({ id: mid, method: "Runtime.evaluate", params: { expression: e, returnByValue: true, awaitPromise: true } })); const r = await new Promise((res) => pend.set(mid, res)); return r.result?.result?.value; };

// 1. Open panel 09, paste JD
await ev(`(async () => {
  const h = [...document.querySelectorAll("button,div")].find(b => b.textContent.trim().startsWith("09") && /Keywords/.test(b.textContent) && b.textContent.length < 80);
  if (h) h.click();
  await new Promise(r=>setTimeout(r,400));
  const ta = document.querySelector("#rb-job-description");
  const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, "value").set;
  setter.call(ta, "Full Stack Software Engineer\\n\\nRequirements:\\n- Strong proficiency in React, Node.js and Python\\n- Experience with CI/CD and REST APIs\\n- Required: Kubernetes and Docker\\n\\nNice to have:\\n- WebRTC experience");
  ta.dispatchEvent(new Event("input", { bubbles: true }));
})()`);
await new Promise(r => setTimeout(r, 4500)); // debounce + API

// 2. Capture pre-optimize counts, click optimize
console.log("PRE:", await ev(`(async () => {
  const counts = [...document.querySelectorAll("span")].find(e => /terms identified/.test(e.textContent))?.textContent.trim();
  const btn = [...document.querySelectorAll("button")].find(b => /Optimize Entire Resume/.test(b.textContent));
  if (btn) btn.click(); await new Promise(r=>setTimeout(r,700));
  const applyAll = [...document.querySelectorAll("button")].find(b => /Apply all changes/.test(b.textContent));
  const has = !!applyAll;
  if (applyAll) applyAll.click();
  return JSON.stringify({ counts, overlayOpened: has });
})()`));
await new Promise(r => setTimeout(r, 5000)); // apply + re-analysis (debounced ref + API)

// 3. Post-apply state: results card, counts, optimize block state
console.log("POST:", await ev(`JSON.stringify({
  resultsCard: document.body.innerText.includes("Resume Optimization Complete"),
  counts: [...document.querySelectorAll("span")].find(e => /terms identified/.test(e.textContent))?.textContent.trim(),
  optimizePrompt: [...document.querySelectorAll("button")].some(b => /Optimize Entire Resume/.test(b.textContent)),
  completionMsg: /Optimization complete — every evidence-backed/.test(document.body.innerText),
  summary: document.querySelector("textarea") ? null : null,
})`));
// 4. Details of results card
console.log("CARD:", await ev(`(() => {
  const card = [...document.querySelectorAll("div")].find(d => d.textContent.includes("Resume Optimization Complete") && d.children.length < 8);
  return card ? card.innerText.slice(0, 900) : "NO CARD";
})()`));
// 5. Summary field after apply
console.log("SUMMARY:", await ev(`(() => {
  const t = [...document.querySelectorAll("textarea")].find(t => /focused on building/i.test(t.value || ""));
  return t ? t.value.slice(0, 300) : "N/A";
})()`));
ws.close();
