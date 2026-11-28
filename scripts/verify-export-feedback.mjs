// Verify mandatory feedback after export + icon presence. Usage:
//   APP_URL=http://localhost:3000/resume-builder node scripts/verify-export-feedback.mjs
import WebSocket from "ws";
const APP = process.env.APP_URL || "http://localhost:3000/resume-builder";
const { webSocketDebuggerUrl } = await (await fetch("http://localhost:9223/json/version")).json();
const ws = new WebSocket(webSocketDebuggerUrl, { maxPayload: 256 * 1024 * 1024 });
await new Promise((r) => ws.once("open", r));
let seq = 0; const pending = new Map();
ws.on("message", (raw) => { const m = JSON.parse(raw); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } });
const send = (method, params = {}, sessionId) => new Promise((res, rej) => {
  const id = ++seq; const t = setTimeout(() => rej(new Error("timeout " + method)), 30000);
  pending.set(id, (m) => { clearTimeout(t); m.error ? rej(new Error(m.error.message)) : res(m.result); });
  ws.send(JSON.stringify({ id, method, params, sessionId }));
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const { targetId } = await send("Target.createTarget", { url: "about:blank" });
const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
await send("Page.enable", {}, sessionId);
await send("Runtime.enable", {}, sessionId);
async function evalJs(expression) {
  const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }, sessionId);
  if (r.exceptionDetails) throw new Error("page: " + JSON.stringify(r.exceptionDetails.exception?.description || r.exceptionDetails.text).slice(0, 300));
  return r.result?.value;
}
async function waitFor(expression, timeout = 20000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) { try { if (await evalJs(expression)) return true; } catch {} await sleep(400); }
  return false;
}

await send("Page.navigate", { url: APP }, sessionId);
await waitFor(`document.readyState === "complete"`, 25000);
await waitFor(`[...document.querySelectorAll('button')].some(b=>/^(edit|.*new resume.*|build my resume)/i.test(b.textContent.trim()))`, 20000);
await sleep(1500);
await evalJs(`(() => { const b=[...document.querySelectorAll('button')].find(x=>/accept all/i.test(x.textContent)); if(b){b.click();return 1} return 0 })()`).catch(()=>0);
// fresh identity
await evalJs(`localStorage.removeItem('nx_feedback_submitted'); localStorage.removeItem('nx_vid'); 'cleared'`);

// go into editor (edit existing resume or create)
console.log("enter editor:", await evalJs(`(() => {
  const b=[...document.querySelectorAll('button')].find(x=>/^edit\\b/i.test(x.textContent.trim()));
  if(b){b.click();return 'edit clicked'}
  const c=[...document.querySelectorAll('button')].find(x=>/create a new resume|new resume|build my resume/i.test(x.textContent));
  if(c){c.click();return 'create clicked'}
  return 'no entry';
})()`));
await waitFor(`!!document.querySelector('.rb-live-preview .rb-resume-sheet')`, 20000);
console.log("sheet:", await evalJs(`!!document.querySelector('.rb-live-preview .rb-resume-sheet')`));

// icons present?
console.log("icons:", await evalJs(`JSON.stringify({
  importBtn: [...document.querySelectorAll('button')].some(b=>b.textContent.trim()==='Import'&&b.querySelector('svg')),
  exportBtn: [...document.querySelectorAll('button')].some(b=>/Export PDF/.test(b.textContent)&&b.querySelector('svg')),
})`));

// TEST A: export-failure path — hide the sheet so runPrint early-returns
await evalJs(`(() => { const s=document.querySelector('.rb-live-preview .rb-resume-sheet'); s&&(s.id='hidden-sheet', s.classList.remove('rb-resume-sheet')); return 'hid sheet' })()`);
await evalJs(`(() => { const b=[...document.querySelectorAll('button')].find(x=>/Export PDF/.test(x.textContent)); b.click(); return 'clicked export (should fail)' })()`);
await sleep(1500);
console.log("A fail-path:", await evalJs(`JSON.stringify({overlay: !!document.querySelector('[aria-label="Required feedback"]'), toast: document.body.innerText.match(/Open the editor preview|Export failed/)?.[0]||null})`));
// restore sheet
await evalJs(`(() => { const s=document.getElementById('hidden-sheet'); s&&(s.classList.add('rb-resume-sheet'), s.removeAttribute('id')); return 'restored' })()`);

// TEST B: real export — stub window.print to record + emit afterprint (Chrome CDP can't dismiss native dialog)
await evalJs(`window.__printCalled=0; window.print=()=>{window.__printCalled++;window.dispatchEvent(new Event('afterprint'));return true}; 'stubbed'`);
await evalJs(`(() => { const b=[...document.querySelectorAll('button')].find(x=>/Export PDF/.test(x.textContent)); b.click(); return 'clicked export' })()`);
await waitFor(`!!document.querySelector('[aria-label="Required feedback"]')`, 6000);
console.log("B after export:", await evalJs(`JSON.stringify({printCalled: window.__printCalled, overlay: !!document.querySelector('[aria-label="Required feedback"]'), title: [...document.querySelectorAll('h4')].map(h=>h.textContent.trim()).find(t=>/How was your resume/.test(t))||null})`));

// overlay blocks nav? — try to click a nav button underneath
console.log("nav-blocked check:", await evalJs(`(() => {
  const nav=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Templates');
  if(!nav) return 'no nav btn';
  const r=nav.getBoundingClientRect();
  const top=document.elementFromPoint(r.x+r.width/2, r.y+r.height/2);
  return JSON.stringify({navCovered: !nav.contains(top) && top!==nav});
})()`));

// required fields: submit disabled until rating + experience picked
console.log("submit-disabled-before:", await evalJs(`(() => {
  const b=[...document.querySelectorAll('button')].find(x=>x.textContent.trim()==='Send feedback');
  return JSON.stringify({disabled: b.disabled, hint: document.body.innerText.includes('required')});
})()`));
await evalJs(`(() => { const s=[...document.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')==='4 stars'); s&&s.click(); return 'picked 4 stars' })()`);
await sleep(300);
console.log("still-disabled (no exp yet):", await evalJs(`[...document.querySelectorAll('button')].find(x=>x.textContent.trim()==='Send feedback').disabled`));
await evalJs(`(() => { const b=[...document.querySelectorAll('button')].find(x=>x.textContent.trim()==='Good'); b&&b.click(); return 'picked Good' })()`);
await sleep(300);
console.log("enabled-now:", await evalJs(`![...document.querySelectorAll('button')].find(x=>x.textContent.trim()==='Send feedback').disabled`));

// wait past bot threshold then submit
await sleep(1600);
await evalJs(`(() => { const b=[...document.querySelectorAll('button')].find(x=>x.textContent.trim()==='Send feedback'); b.click(); return 'submitted' })()`);
await waitFor(`document.body.innerText.includes('feedback received')||document.body.innerText.includes('Thank you')`, 8000);
console.log("after submit:", await evalJs(`JSON.stringify({thanks: document.body.innerText.includes('feedback received'), key: localStorage.getItem('nx_feedback_submitted')})`));
await waitFor(`!document.querySelector('[aria-label="Required feedback"]')`, 8000);
console.log("overlay closed, view:", await evalJs(`JSON.stringify({overlayGone: !document.querySelector('[aria-label="Required feedback"]'), editor: !!document.querySelector('.rb-live-preview .rb-resume-sheet'), title: [...document.querySelectorAll('h3,h4')].map(h=>h.textContent.trim()).slice(0,3)})`));

// TEST C: second export does NOT re-trigger (already submitted)
await evalJs(`window.__printCalled=0; 'reset'`);
await evalJs(`(() => { const b=[...document.querySelectorAll('button')].find(x=>/Export PDF/.test(x.textContent)); b.click(); return '2nd export' })()`);
await sleep(2500);
console.log("C 2nd export:", await evalJs(`JSON.stringify({printCalled: window.__printCalled, overlay: !!document.querySelector('[aria-label="Required feedback"]')})`));

// TEST D: mobile viewport — icons still visible on both buttons
await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }, sessionId);
await sleep(1200);
console.log("D mobile:", await evalJs(`JSON.stringify({
  importBtn: [...document.querySelectorAll('button')].filter(b=>b.textContent.trim()==='Import').map(b=>({vis: b.getBoundingClientRect().width>0&&b.getBoundingClientRect().height>0, svg: !!b.querySelector('svg')})),
  exportBtn: [...document.querySelectorAll('button')].filter(b=>/Export PDF/.test(b.textContent)).map(b=>({vis: b.getBoundingClientRect().width>0&&b.getBoundingClientRect().height>0, svg: !!b.querySelector('svg')})),
})`));
await send("Emulation.clearDeviceMetricsOverride", {}, sessionId);

await send("Target.closeTarget", { targetId });
ws.close(); process.exit(0);
