// Drives the real Resume Builder UI via CDP: opens the Import modal, sets a
// PDF on the real <input type=file>, waits for a FRESH toast (waits for the
// prior toast to clear first), then reads the imported resume from
// localStorage and screenshots the editor.
import { writeFileSync, readFileSync, existsSync, mkdirSync } from "fs";
import WebSocket from "ws";

const APP = process.env.APP_URL || "http://localhost:3000/resume-builder";
const UI = "/tmp/resume-audit/ui";
mkdirSync(UI, { recursive: true });
const RESULTS_PATH = `${UI}/results.json`;
const loadResults = () => (existsSync(RESULTS_PATH) ? JSON.parse(readFileSync(RESULTS_PATH, "utf8")) : {});
const saveResults = (r) => writeFileSync(RESULTS_PATH, JSON.stringify(r, null, 2));
const CVS = process.argv[2] ? process.argv[2].split(",") :
  ["accountant","advocate","arts","aviation","banking","data-sci","designer","devops","education","hr","it","mgmt","python-dev","react-dev","testing"];
const STORAGE_KEY = "novexahub-resume-studio-v1";

// Close orphaned resume-builder tabs from previous runs — leaked pages keep
// their OCR workers alive and starve later runs of memory.
try {
  const targets = await (await fetch("http://localhost:9223/json/list")).json();
  for (const t of targets.filter((x) => x.type === "page" && /resume-builder/.test(x.url || ""))) {
    await fetch("http://localhost:9223/json/close/" + t.id);
  }
} catch {}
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
    const timer = setTimeout(() => reject(new Error("timeout " + method)), 60000);
    pending.set(id, (msg) => { clearTimeout(timer); msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result); });
    ws.send(JSON.stringify({ id, method, params, sessionId }));
  });
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const { targetId } = await send("Target.createTarget", { url: "about:blank" });
const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
await send("Page.enable", {}, sessionId);
await send("Runtime.enable", {}, sessionId);
await send("DOM.enable", {}, sessionId);

async function evalJs(expression) {
  const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }, sessionId);
  if (r.exceptionDetails) throw new Error("page: " + JSON.stringify(r.exceptionDetails.exception?.description || r.exceptionDetails.text).slice(0, 300));
  return r.result?.value;
}
async function waitFor(expression, timeout = 20000, label = "") {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    try { if (await evalJs(expression)) return true; } catch {}
    await sleep(250);
  }
  throw new Error("waitFor timeout: " + (label || expression));
}
async function setFile(absPath) {
  const { root } = await send("DOM.getDocument", {}, sessionId);
  const { nodeId } = await send("DOM.querySelector", { nodeId: root.nodeId, selector: 'input[type="file"][accept*=".pdf"]' }, sessionId);
  if (!nodeId) throw new Error("file input not found");
  await send("DOM.setFileInputFiles", { files: [absPath], nodeId }, sessionId);
}
const toast = () => evalJs(`(document.querySelector('.rb-toast')||{}).textContent||""`);
const storedResumes = () => evalJs(`JSON.parse(localStorage.getItem('${STORAGE_KEY}')||'[]')`);
async function waitToastGone() {
  const t0 = Date.now();
  while (Date.now() - t0 < 12000) {
    if (!(await toast())) return;
    await sleep(300);
  }
}
// The file input is disabled while `busy` — its re-enable is the reliable
// end-of-import signal (OCR progress toasts can clear mid-operation).
const busyExpr = `!!document.querySelector('input[type="file"][accept*=".pdf"]')?.disabled`;
async function waitImportDone(timeout = 200000) {
  try { await waitFor(`${busyExpr}===true`, 15000, "busy start"); } catch {}
  await waitFor(`${busyExpr}===false`, timeout, "import completion (busy clear)");
  await sleep(350);
}
async function screenshot(tag) {
  const { data } = await send("Page.captureScreenshot", { format: "png" }, sessionId);
  writeFileSync(`${UI}/${tag}.png`, Buffer.from(data, "base64"));
}
async function openImportModal() {
  const found = await evalJs(`(() => {
    const b = [...document.querySelectorAll('button')].find(b => /import/i.test(b.textContent || ""));
    if (b) { b.click(); return b.textContent.trim().slice(0, 60); }
    return "";
  })()`);
  await waitFor(`!!document.querySelector('input[type="file"][accept*=".pdf"]')`, 8000, "import modal (clicked: " + found + ")");
}
async function closeModal() {
  await evalJs(`document.querySelector('.rb-modal-backdrop')?.dispatchEvent(new MouseEvent('mousedown',{bubbles:true}))`);
  await sleep(400);
}

// ── Boot the app with two marker resumes (preservation checks) ────────────
const marker = (id, name) => ({
  id, title: name + " TITLE", template: "vertical", accent: "#000000",
  profile: { fullName: name, headline: "Marker Headline", email: name.toLowerCase().replace(/\s/g, "") + "@x.com", phone: "111", location: "Marker City", website: "", linkedin: "", github: "", summary: "marker summary " + id, photo: "" },
  experience: [{ id: "e1", role: "Marker Role", company: "Marker Co", location: "", start: "Jan 2000", end: "Present", details: "marker details" }],
  education: [], projects: [], skills: ["MarkerSkill"], languages: [], certificates: [],
  achievements: [], interests: [], keywords: [],
  sectionOrder: ["profile", "summary", "experience", "education", "projects", "skills", "certificates", "languages", "achievements", "interests"], design: {},
});
await send("Page.navigate", { url: APP }, sessionId);
await waitFor(`!!document.querySelector('button')`, 30000, "app boot");
await sleep(2000);
await evalJs(`localStorage.setItem('${STORAGE_KEY}', JSON.stringify([${JSON.stringify(marker("m1", "MARKER ONE"))}, ${JSON.stringify(marker("m2", "MARKER TWO"))}]))`);
await evalJs(`localStorage.setItem('rb-ocr-debug', '1')`);
await send("Page.navigate", { url: APP }, sessionId);
await sleep(3500);

const results = loadResults();
for (const name of CVS) {
  const r = { cv: name };
  try {
    // ── Phase 1: ORIGINAL image-only PDF → in-app OCR pipeline ──
    await waitToastGone();
    const t0 = Date.now();
    await openImportModal();
    await setFile(`/tmp/resume-audit/${name}.pdf`);
    await waitImportDone(240000);
    r.originalToast = await toast();
    r.originalImported = /imported resume applied/i.test(r.originalToast || "");
    r.ocrMs = Date.now() - t0;
    let resumes = await storedResumes();
    r.originalResume = resumes.find((x) => x.title?.endsWith("— Resume") || x.title === "Imported resume") || resumes[0] || null;
    r.otherAfterOriginal = resumes.some((x) => x.profile?.fullName === "MARKER TWO");
    // OCR diagnostics: per-page word counts + any swallowed page errors.
    r.ocrErrors = await evalJs(`JSON.stringify(window.__rbOcrErrors || [])`).then(JSON.parse).catch(() => []);
    r.ocrPageWords = await evalJs(`JSON.stringify(window.__rbOcrPageWords || [])`).then(JSON.parse).catch(() => []);
    await evalJs(`window.__rbOcrErrors = []; window.__rbOcrPageWords = [];`).catch(() => {});
    await screenshot(`${name}.original`);

    // ── Phase 2: searchable twin → real pdf.js text layer → parse → editor ──
    await waitToastGone();
    await openImportModal();
    await setFile(`/tmp/resume-audit/searchable/${name}.pdf`);
    await waitImportDone(120000);
    r.searchableToast = await toast();
    r.imported = /imported resume applied/i.test(r.searchableToast || "");
    resumes = await storedResumes();
    // applyImportedResume replaces the ACTIVE resume — resumes[0] after every
    // import in this session. Title is "Imported resume" when no name parsed.
    r.resume = resumes.find((x) => x.title?.endsWith("— Resume") || x.title === "Imported resume") || resumes[0] || null;
    // The OTHER marker resume must survive the import untouched.
    r.otherResumeIntact = resumes.some((x) => x.profile?.fullName === "MARKER TWO");
    r.totalResumes = resumes.length;
    await screenshot(`${name}.imported`);
  } catch (e) {
    r.error = String(e).slice(0, 400);
    try { await screenshot(`${name}.error`); } catch {}
    try { await evalJs(`location.reload()`); await sleep(3500); } catch {}
  }
  results[name] = r;
  console.log(name,
    "| ocr:", r.originalImported ? `OCR-IMPORTED✓(${Math.round((r.ocrMs||0)/1000)}s)` : JSON.stringify(r.originalToast),
    "| twin:", r.imported ? "IMPORTED✓" : JSON.stringify(r.searchableToast),
    "| other:", r.otherResumeIntact,
    r.error ? "| ERR " + r.error.slice(0, 80) : "");
  saveResults(results);
}
try { await send("Target.closeTarget", { targetId }); } catch {}
process.exit(0);

// ── TXT path check ──
try {
  await waitToastGone();
  await openImportModal();
  await setFile(`/tmp/resume-audit/out/python-dev.text.txt`);
  await waitFor(`(document.querySelector('.rb-toast')||{}).textContent?.length>0`, 25000);
  await sleep(300);
  results.__txt = { toast: await toast() };
  console.log("txt import:", results.__txt.toast);
} catch (e) { console.log("txt import ERR", e.message); }

saveResults(results);
ws.close();
process.exit(0);
