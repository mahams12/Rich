// Builds searchable PDFs from image scans: original page JPEG as the visual
// layer + invisible text (rendering mode 3) at Vision OCR bounding boxes —
// the same technique ocrmypdf uses. The result exercises the real
// pdf.js → pdfPageToLines path exactly like a digitally-authored PDF.
import { readFileSync, writeFileSync, readdirSync } from "fs";

const OUT = "/tmp/resume-audit/out";
const JPG = "/tmp/resume-audit/jpg";
const DST = "/tmp/resume-audit/searchable";
// JPEG pixel dims parsed from the file header (SOF0/SOF2 markers).
function jpegDims(buf) {
  let i = 2;
  while (i < buf.length - 9) {
    if (buf[i] !== 0xff) { i += 1; continue; }
    const marker = buf[i + 1];
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return [buf.readUInt16BE(i + 7), buf.readUInt16BE(i + 5)];
    }
    i += 2 + buf.readUInt16BE(i + 2);
  }
  throw new Error("jpeg dims not found");
}

const esc = (s) => s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)")
  // WinAnsi can't hold smart quotes/dashes — map to nearest ASCII.
  .replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, "-")
  .replace(/[•●▪◦‣]/g, "*").replace(/[^\x20-\x7E]/g, "");

function buildPdf(name) {
  const obs = JSON.parse(readFileSync(`${OUT}/${name}.obs.json`, "utf8"));
  const jpg = readFileSync(`${JPG}/${name}.jpg`);
  const [pw, ph] = jpegDims(jpg);
  // Page space: 1000 units wide (OCR space), height proportional.
  const W = 1000, H = Math.round(1000 * ph / pw);

  // Content stream: draw image full-page, then invisible text at obs boxes.
  // Vision boxes are normalized bottom-left origin, already scaled x1000.
  let cs = `q ${W} 0 0 ${H} 0 0 cm /Im0 Do Q\n`;
  for (const o of obs) {
    const t = esc(o.text);
    if (!t) continue;
    const fontSize = Math.max(4, o.h * 0.72); // box height ≈ line height
    cs += `BT /F1 ${fontSize.toFixed(1)} Tf 3 Tr ${o.x.toFixed(1)} ${o.y.toFixed(1)} Td (${t}) Tj ET\n`;
  }
  const csBuf = Buffer.from(cs, "latin1");

  const objs = [];
  objs.push(Buffer.from("<< /Type /Catalog /Pages 2 0 R >>"));
  objs.push(Buffer.from("<< /Type /Pages /Kids [3 0 R] /Count 1 >>"));
  objs.push(Buffer.from(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 4 0 R >> /XObject << /Im0 5 0 R >> /ProcSet [/PDF /Text /ImageC] >> /Contents 6 0 R >>`));
  objs.push(Buffer.from("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"));
  objs.push(Buffer.concat([
    Buffer.from(`<< /Type /XObject /Subtype /Image /Width ${pw} /Height ${ph} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`),
    jpg, Buffer.from("\nendstream"),
  ]));
  objs.push(Buffer.concat([
    Buffer.from(`<< /Length ${csBuf.length} >>\nstream\n`),
    csBuf, Buffer.from("endstream"),
  ]));

  const parts = [Buffer.from("%PDF-1.4\n%âãÏÓ\n")];
  const offsets = [];
  let pos = parts[0].length;
  objs.forEach((body, i) => {
    const head = Buffer.from(`${i + 1} 0 obj\n`);
    offsets.push(pos);
    parts.push(head, body, Buffer.from("\nendobj\n"));
    pos += head.length + body.length + 7;
  });
  const xrefPos = pos;
  let xref = `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  offsets.forEach((o) => { xref += String(o).padStart(10, "0") + " 00000 n \n"; });
  parts.push(Buffer.from(xref + `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`));
  return Buffer.concat(parts);
}

for (const file of readdirSync(JPG)) {
  const name = file.replace(/\.jpg$/, "");
  const pdf = buildPdf(name);
  writeFileSync(`${DST}/${name}.pdf`, pdf);
  console.log(name, pdf.length, "bytes");
}
