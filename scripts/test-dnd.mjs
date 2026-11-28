import { execFile } from "node:child_process";
import http from "node:http";
import WebSocket from "ws";

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const URL_ = "http://localhost:3000/resume-builder?view=editor";

const chrome = execFile(CHROME, [
  "--headless=new", "--disable-gpu", "--remote-debugging-port=9223",
  "--window-size=1400,1000", "--no-first-run", "--user-data-dir=/tmp/chrome-dnd-prof",
  URL_,
]);

const get = (path) => new Promise((res, rej) => {
  http.get({ host: "127.0.0.1", port: 9223, path }, (r) => {
    let d = ""; r.on("data", (c) => (d += c)); r.on("end", () => res(JSON.parse(d)));
  }).on("error", rej);
});

await new Promise((r) => setTimeout(r, 4000));
const targets = await get("/json");
const page = targets.find((t) => t.url.includes("resume-builder")) || targets[0];
const ws = new WebSocket(page.webSocketDebuggerUrl);
let id = 0;
const send = (method, params = {}) => new Promise((res) => {
  const mid = ++id;
  const h = (msg) => {
    const j = JSON.parse(msg);
    if (j.id === mid) { ws.off("message", h); res(j.result); }
  };
  ws.on("message", h);
  ws.send(JSON.stringify({ id: mid, method, params }));
});
await new Promise((r) => ws.on("open", r));
await send("Runtime.enable");
await new Promise((r) => setTimeout(r, 5000));

const evalJs = async (expression) => {
  const { result, exceptionDetails } = await send("Runtime.evaluate", { returnByValue: true, expression, awaitPromise: true });
  if (exceptionDetails) return { error: exceptionDetails.text + " " + (exceptionDetails.exception?.description || "") };
  return result.value;
};

// Dev-mode first compile is slow — poll until React has mounted the editor.
for (let i = 0; i < 40; i++) {
  const ready = await evalJs(`!!document.querySelector('[aria-label^="Drag to reorder"]')`);
  if (ready) break;
  await new Promise((r) => setTimeout(r, 500));
}
await new Promise((r) => setTimeout(r, 1500));

// The editor column order mirrors the resume's sectionOrder.
const readSectionTitles = `(() => [...document.querySelectorAll(".rb-fields-panel details.rs-acc")]
  .map((d) => d.querySelector("summary .font-semibold")?.textContent.trim() || "?"))()`;

console.log("panels before:", JSON.stringify(await evalJs(readSectionTitles)));

// Drag "Work experience" panel above "Personal details".
const sectionDrop = await evalJs(`(() => {
  const grip = document.querySelector('[aria-label="Drag to reorder Work experience"]');
  const target = document.querySelector('[aria-label="Drag to reorder Personal details"]');
  if (!grip || !target) return { error: "grips not found", grip: !!grip, target: !!target };
  const dstPanel = target.closest("details");
  const dt = new DataTransfer();
  grip.dispatchEvent(new DragEvent("dragstart", { bubbles: true, dataTransfer: dt }));
  dstPanel.dispatchEvent(new DragEvent("dragover", { bubbles: true, dataTransfer: dt, cancelable: true }));
  dstPanel.dispatchEvent(new DragEvent("drop", { bubbles: true, dataTransfer: dt, cancelable: true }));
  grip.dispatchEvent(new DragEvent("dragend", { bubbles: true, dataTransfer: dt }));
  return { ok: true };
})()`);
console.log("section drop:", JSON.stringify(sectionDrop));
await new Promise((r) => setTimeout(r, 500));
console.log("panels after:", JSON.stringify(await evalJs(readSectionTitles)));

// The preview's document sections must follow the same order.
console.log("preview section headings:", JSON.stringify(await evalJs(`(() => {
  const sheet = document.querySelector(".rb-live-preview") || document.querySelector(".rb-editor-preview") || document.body;
  const scope = sheet.querySelector(".rb-resume-sheet") ? sheet.querySelector(".rb-resume-sheet") : sheet;
  const hs = [...scope.querySelectorAll("h1,h2,h3,h4")].map((h) => h.textContent.trim()).filter(Boolean);
  return hs.slice(0, 12);
})()`)));

// Add a second project, then drag Project 2 above Project 1.
await evalJs(`(() => {
  const btn = [...document.querySelectorAll("button")].find((b) => b.textContent.includes("Add project"));
  if (btn) btn.click();
  return true;
})()`);
await new Promise((r) => setTimeout(r, 400));

const readProjects = `(() => [...document.querySelectorAll('[aria-label="Drag to reorder project 1"], [aria-label="Drag to reorder project 2"]')]
  .map((g) => g.closest("div[class*='rounded-xl']").querySelector("input")?.value || "?"))()`;
console.log("projects before:", JSON.stringify(await evalJs(readProjects)));

const projDrop = await evalJs(`(() => {
  const grip = document.querySelector('[aria-label="Drag to reorder project 2"]');
  if (!grip) return { error: "no project-2 grip" };
  const card1 = document.querySelector('[aria-label="Drag to reorder project 1"]').closest("div[class*='rounded-xl']");
  const dt = new DataTransfer();
  grip.dispatchEvent(new DragEvent("dragstart", { bubbles: true, dataTransfer: dt }));
  card1.dispatchEvent(new DragEvent("dragover", { bubbles: true, dataTransfer: dt, cancelable: true }));
  card1.dispatchEvent(new DragEvent("drop", { bubbles: true, dataTransfer: dt, cancelable: true }));
  grip.dispatchEvent(new DragEvent("dragend", { bubbles: true, dataTransfer: dt }));
  return { ok: true };
})()`);
console.log("project drop:", JSON.stringify(projDrop));
await new Promise((r) => setTimeout(r, 400));
console.log("projects after:", JSON.stringify(await evalJs(readProjects)));

ws.close(); chrome.kill();
process.exit(0);
