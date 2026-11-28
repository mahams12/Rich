import { getDocument } from "../node_modules/pdfjs-dist/legacy/build/pdf.js";
const doc = await getDocument("/tmp/user-cv.pdf").promise;
let out = "";
for (let p = 1; p <= doc.numPages; p++) {
  const page = await doc.getPage(p);
  const tc = await page.getTextContent();
  let lastY = null;
  for (const item of tc.items) {
    const y = item.transform[5];
    if (lastY !== null && Math.abs(y - lastY) > 2) out += "\n";
    else if (lastY !== null) out += " ";
    out += item.str;
    lastY = y;
  }
  out += "\n";
}
console.log(out);
