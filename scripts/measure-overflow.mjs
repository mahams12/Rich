import { execFile } from "node:child_process";
import http from "node:http";
import WebSocket from "ws";

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const URL_ = process.argv[2] || "http://localhost:3000/resume-builder";
const WIDTH = Number(process.argv[3] || 390);

const chrome = execFile(CHROME, [
  "--headless=new", "--disable-gpu", `--remote-debugging-port=9222`,
  `--window-size=${WIDTH},844`, "--no-first-run", "--user-data-dir=/tmp/chrome-cdp-prof",
  URL_,
]);

const get = (path) => new Promise((res, rej) => {
  http.get({ host: "127.0.0.1", port: 9222, path }, (r) => {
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
await send("Page.enable");
await new Promise((r) => setTimeout(r, 5000));

const { result } = await send("Runtime.evaluate", {
  returnByValue: true,
  expression: `(() => {
    const vw = document.documentElement.clientWidth;
    const out = { vw, scrollW: document.documentElement.scrollWidth, bodyW: document.body.scrollWidth, wide: [] };
    document.querySelectorAll("*").forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width > vw + 4 || r.right > vw + 4) {
        out.wide.push({ tag: el.tagName, cls: (el.className + "").slice(0, 90), w: Math.round(r.width), right: Math.round(r.right) });
      }
    });
    out.wide = out.wide.slice(0, 40);
    return out;
  })()`,
});
console.log(JSON.stringify(result.value, null, 1));
ws.close(); chrome.kill();
process.exit(0);
