// One-off: split resume-builder.css into document styles (keep) vs legacy UI styles (review).
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const SRC = path.join(ROOT, "src/app/resume-builder/resume-builder.css");
const OUT_DOC = path.join(ROOT, "src/app/resume-builder/resume-document.css");
const OUT_UI = "/tmp/resume-ui-legacy.css";

const css = fs.readFileSync(SRC, "utf8");

const DOC_RE = new RegExp(
  [
    "rb-resume",                                  // sheet + every document-internal class
    "rb-template-(professional|chrono|elegant|circular|modern|luxe|classic|casual|horizontal|vertical|atelier|swiss|folio|signal|monogram|gridline|minimal|executive|tech|compact)",
    "rb-photo-(circle|rounded|square)",           // document photo shapes
    "rb-font-", "rb-density-", "rb-sections-",    // document design modifiers
    "rb-professional-",                           // professional body/aside
    "rb-vertical-",                               // vertical timeline parts
    "rb-sidebar-(photo|role|contact|block)",      // sidebar template parts
    "rb-sidebar-photo-header",
    "rb-live-preview",                            // print pipeline hooks
    "@page",
  ].join("|"),
);
const UI_EXCLUDE = /rb-resume-card|rb-resume-grid/;

function isDoc(prelude) {
  return DOC_RE.test(prelude) && !UI_EXCLUDE.test(prelude);
}

// Split a stylesheet text into top-level blocks.
function splitTop(text) {
  const blocks = [];
  let i = 0, buf = "";
  const n = text.length;
  while (i < n) {
    if (text.startsWith("/*", i)) {
      const end = text.indexOf("*/", i);
      buf += text.slice(i, end === -1 ? n : end + 2);
      i = end === -1 ? n : end + 2;
      continue;
    }
    const brace = text.indexOf("{", i);
    if (brace === -1) { buf += text.slice(i); break; }
    const prelude = buf + text.slice(i, brace);
    buf = "";
    let depth = 1, j = brace + 1;
    while (j < n && depth > 0) {
      if (text.startsWith("/*", j)) { const end = text.indexOf("*/", j); j = end === -1 ? n : end + 2; continue; }
      if (text[j] === "{") depth += 1;
      else if (text[j] === "}") depth -= 1;
      j += 1;
    }
    blocks.push({ prelude: prelude.trim(), body: text.slice(brace + 1, j - 1) });
    i = j;
  }
  return blocks;
}

const docParts = [];
const uiParts = [];

function emit(blocks) {
  for (const block of blocks) {
    const raw = block.prelude;
    if (!raw) { uiParts.push(block.body); continue; }
    // Comments preceding a rule are captured into its prelude — strip them for
    // classification but keep them attached to the emitted rule.
    const p = raw.replace(/\/\*[\s\S]*?\*\//g, "").trim();
    if (!p) { uiParts.push(block.body); continue; }
    if (p.startsWith("@")) {
      // Recurse into @media/@supports so inner rules are classified individually.
      const inner = splitTop(block.body);
      const docInner = [];
      const uiInner = [];
      for (const b of inner) (isDoc(b.prelude) ? docInner : uiInner).push(b);
      // @page / @font-face style at-rules with no classifiable inner rules:
      const leafDoc = isDoc(p) || p.startsWith("@page");
      if (inner.length === 0) (leafDoc ? docParts : uiParts).push(`${raw} {${block.body}}`);
      else {
        if (docInner.length) docParts.push(`${p} {${docInner.map((b) => `${b.prelude} {${b.body}}`).join("\n")}}`);
        if (uiInner.length) uiParts.push(`${p} {${uiInner.map((b) => `${b.prelude} {${b.body}}`).join("\n")}}`);
      }
      continue;
    }
    (isDoc(p) ? docParts : uiParts).push(`${raw} {${block.body}}`);
  }
}

emit(splitTop(css));

fs.writeFileSync(OUT_DOC, "/* NovexaHub Resume Studio — resume document templates & print pipeline.\n   These rules render the actual resume/CV document (keep with templates logic). */\n\n" + docParts.join("\n\n") + "\n");
fs.writeFileSync(OUT_UI, uiParts.join("\n\n"));
console.log("doc rules:", docParts.length, "ui rules:", uiParts.length);
