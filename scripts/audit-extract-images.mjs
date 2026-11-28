// Extract the dominant embedded image from each audit PDF → PNG.
// pdfjs image objs: kind 1 = 1bpp gray, 2 = RGB24, 3 = RGBA32.
import { createRequire } from "module";
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from "fs";
const require = createRequire(import.meta.url);
const pdfjs = require("pdfjs-dist/legacy/build/pdf.js");
const sharp = require("sharp");

const DIR = "/tmp/resume-audit";
const OUT = "/tmp/resume-audit/img";
mkdirSync(OUT, { recursive: true });

for (const file of readdirSync(DIR).filter((f) => f.endsWith(".pdf")).sort()) {
  const name = file.replace(/\.pdf$/, "");
  try {
    const doc = await pdfjs.getDocument({ data: new Uint8Array(readFileSync(DIR + "/" + file)) }).promise;
    let best = null;
    for (let p = 1; p <= Math.min(doc.numPages, 3); p++) {
      const page = await doc.getPage(p);
      const ops = await page.getOperatorList();
      for (let i = 0; i < ops.fnArray.length; i++) {
        if (![pdfjs.OPS.paintImageXObject, pdfjs.OPS.paintJpegXObject, pdfjs.OPS.paintInlineImageXObject].includes(ops.fnArray[i])) continue;
        const img = await new Promise((res) => {
          try {
            const arg = ops.argsArray[i][0];
            if (arg && typeof arg === "object" && arg.data) return res(arg); // inline image
            const v = page.objs.get(arg, res);
            if (v && v.data) res(v);
          } catch { res(null); }
        });
        if (img && img.data && (!best || img.width * img.height > best.width * best.height)) best = img;
      }
    }
    if (!best) { console.log(name, "NO IMAGE"); continue; }
    const channels = best.kind === 3 ? 4 : best.kind === 2 ? 3 : 1;
    await sharp(Buffer.from(best.data), { raw: { width: best.width, height: best.height, channels } })
      .png().resize({ width: Math.max(best.width, 1600), kernel: "lanczos3" })
      .toFile(`${OUT}/${name}.png`);
    console.log(name, `${best.width}x${best.height} k${best.kind} → png`);
  } catch (e) { console.log(name, "ERR", String(e).slice(0, 120)); }
}
