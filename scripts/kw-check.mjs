import WebSocket from "ws";
const list = await (await fetch("http://localhost:9222/json/list")).json();
const page = list.find((t) => t.url.includes("resume-builder"));
const ws = new WebSocket(page.webSocketDebuggerUrl, { maxPayload: 64 * 1024 * 1024 });
await new Promise((r) => ws.once("open", r));
let id = 0; const pend = new Map();
ws.on("message", (m) => { const d = JSON.parse(m); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } });
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => (await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true })).result?.result?.value;
for (let i = 0; i < 40; i++) {
  if (await ev(`!!document.querySelector('#rb-job-description')`)) break;
  await new Promise((r) => setTimeout(r, 500));
}
console.log(await ev(`(async () => {
  const kwDetails = [...document.querySelectorAll("details.rs-acc")].find((d) => d.querySelector("summary")?.textContent.includes("09"));
  if (kwDetails && !kwDetails.open) kwDetails.open = true;
  await new Promise((r) => setTimeout(r, 200));
  const ta = document.querySelector("#rb-job-description");
  const JD = "Full Stack Software Engineer. We are looking for a Full Stack Software Engineer to build production web services. Requirements: Strong proficiency in Python, Ruby or JavaScript. Experience with React and modern frontend development. Hands-on experience with AWS or Google Cloud Platform. Required: Docker, Kubernetes and CI/CD pipelines. Solid understanding of software architecture, system design and API development. Nice to have: WebRTC, OpenTelemetry, GPU-based applications, session orchestration and machine lifecycle management. We offer competitive salary and benefits.";
  const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, "value").set;
  setter.call(ta, JD); ta.dispatchEvent(new Event("input", { bubbles: true }));
  await new Promise((r) => setTimeout(r, 3500));
  const text = kwDetails.textContent;
  return JSON.stringify({
    yourKwFirst: text.indexOf("Your keywords") < text.indexOf("Job description"),
    stats: (text.match(/terms identified[^·]*·[^·]*·[^\\n]*/) || ["?"])[0],
    groupHeaders: [...kwDetails.querySelectorAll("p")].map((p) => p.textContent.trim()).filter((t) => /must have|recommended|consider|nice to have/i.test(t)),
    phraseChips: /machine lifecycle management|session orchestration|real.time streaming|software architecture|system design/i.test(text),
    geminiOrLocal: /gemini|local/i.test(text),
    noiseAbsent: !/＋ (different|contribute|implement|millions|complex|technical)/i.test(text),
  }, null, 1);
})()`));
ws.close();
