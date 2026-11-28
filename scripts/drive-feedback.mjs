// Production verification: drives the live Resume Builder feedback form via CDP.
// Submits one genuine test entry as a guest, captures vid + post-submit state.
import WebSocket from "ws";

const APP = process.env.APP_URL || "https://novexahub.live/resume-builder";
const { webSocketDebuggerUrl } = await (await fetch("http://localhost:9223/json/version")).json();
const ws = new WebSocket(webSocketDebuggerUrl, { maxPayload: 512 * 1024 * 1024 });
await new Promise((r) => ws.once("open", r));

let seq = 0;
const pending = new Map();
ws.on("message", (raw) => {
  const msg = JSON.parse(raw);
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
});
function send(method, params = {}, sessionId) {
  return new Promise((resolve, reject) => {
    const id = ++seq;
    const timer = setTimeout(() => reject(new Error("timeout " + method)), 30000);
    pending.set(id, (msg) => { clearTimeout(timer); msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result); });
    ws.send(JSON.stringify({ id, method, params, sessionId }));
  });
}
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
  while (Date.now() - t0 < timeout) {
    try { if (await evalJs(expression)) return true; } catch {}
    await sleep(400);
  }
  return false;
}

await send("Page.navigate", { url: APP }, sessionId);
await waitFor(`document.readyState === "complete"`, 25000);
await sleep(2500);

// Accept any blocking dialogs (cookie/consent)
await send("Page.handleJavaScriptDialog", { accept: true }, sessionId).catch(() => {});
await sleep(300);

// Dismiss cookie banner if present
await evalJs(`(() => { const b=[...document.querySelectorAll('button')].find(x=>/accept all/i.test(x.textContent)); if(b){b.click();return 'accepted'} return 'none' })()`).catch(() => "none");
await sleep(500);

// Fresh guest identity — clear prior run's flags
await evalJs(`localStorage.removeItem('nx_feedback_submitted'); localStorage.removeItem('nx_vid'); 'cleared'`);

// Click Feedback nav
const nav = await evalJs(`(() => { const b=[...document.querySelectorAll('button')].find(x=>x.textContent.trim()==='Feedback'); if(!b) return 'missing'; b.click(); return 'clicked' })()`);
console.log("nav:", nav);
await waitFor(`[...document.querySelectorAll('h4')].some(h=>h.textContent.includes('Tell us how it went'))`, 10000);

const formVisible = await evalJs(`JSON.stringify({textareas: document.querySelectorAll('textarea').length, stars: [...document.querySelectorAll('button')].filter(b=>/star/i.test(b.getAttribute('aria-label')||'')).length})`);
console.log("form:", formVisible);

const vid = await evalJs(`localStorage.getItem('nx_vid')`);
console.log("vid:", vid);

// Fill: 5 stars, Excellent, workedWell text, recommend yes — marker text identifies it as the E2E test
await evalJs(`(() => {
  const star=[...document.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')==='5 stars'); star&&star.click();
  const lvl=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Excellent'); lvl&&lvl.click();
  const set=(el,v)=>{const s=Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set;s.call(el,v);el.dispatchEvent(new Event('input',{bubbles:true}))};
  const t=document.querySelectorAll('textarea');
  set(t[0],'PROD-E2E: two-column import mapped sections cleanly');
  set(t[2],'PROD-E2E: bulk template compare');
  const yes=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Yes'&&b.getAttribute('aria-pressed')!=null); yes&&yes.click();
  return 'filled';
})()`);
await sleep(400);

// Human pacing — stay under no threshold: wait well past the 1.2s bot gate
// before submitting (measured from panel mount).
await sleep(2500);
await evalJs(`(() => { const b=[...document.querySelectorAll('button')].find(x=>x.textContent.trim()==='Send feedback'); b.click(); return 'sent' })()`);

// Wait for thank-you or error
await sleep(3500);
const state = await evalJs(`JSON.stringify({
  thanks: document.body.innerText.includes('feedback received') || document.body.innerText.includes('Thank you'),
  err: (document.querySelector('.bg-rose-50')||{}).innerText || null,
  submittedKey: localStorage.getItem('nx_feedback_submitted')
})`);
console.log("post-submit:", state);

// Verify nudge gone: navigate editor view + check banner absence
const nudge = await evalJs(`JSON.stringify({banner: document.body.innerText.includes('How did your resume turn out')})`);
console.log("nudge visible:", nudge);

await send("Target.closeTarget", { targetId });
ws.close();
process.exit(0);
