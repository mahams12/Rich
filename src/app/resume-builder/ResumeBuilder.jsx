"use client";

import Link from "next/link";
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  DEFAULT_RESUME_DESIGN,
  DEFAULT_SECTION_ORDER,
  blankImportResume,
  makeId,
  parseTextIntoResume,
  pdfPageToLines,
  positionedToLines,
  ocrWordsToPositioned,
  resumePrintTitle,
  safeResume,
  starterResume,
  validateResumeJson,
} from "@/lib/resume/parser";
import { analyzeJobDescription, matchKeywordsToResume, normalizeTermText, termVariants, displayTerm, keywordPriorityReason, extractResumeKeywords, canonicalTerm, isLexiconTerm, keywordSub, dedupeTerms, stripSkillLabel, SUBCATEGORY_ORDER, SUBCATEGORY_LABELS } from "@/lib/resume/keywords";
import { buildOptimizationPlan, applyOptimizationPlan, applyGapPlacements, gapClauseFor, resolveJdEntries } from "@/lib/resume/optimize";
import {
  applyLinks,
  autoLinkLabel,
  cleanCommaList,
  educationLevel,
  educationMeta,
  formatPercentage,
  itemLinks,
  linkLabel,
  normalizeResumeUrl,
  parseCommaList,
  sameCommaItems,
  wordDiff,
} from "@/lib/resume/builder-utils";
import { Icon } from "@/components/ui/Icon";
import { Badge } from "@/components/ui/Button";
import { trackConversion } from "@/components/analytics/Tracker";
import FeedbackPanel from "./FeedbackPanel";
import "./resume-document.css";
import "./studio.css";

const STORAGE_KEY = "novexahub-resume-studio-v1";

const TEMPLATE_OPTIONS = [
  { id: "professional", name: "Professional", note: "Polished charcoal header with a portrait panel", tag: "Corporate", color: "#303846" },
  { id: "chrono", name: "Chrono", note: "A clean chronological career timeline", tag: "Timeline", color: "#315eaa" },
  { id: "elegant", name: "Elegant", note: "Soft teal banner with a dark skills rail", tag: "Elegant", color: "#85b9b4" },
  { id: "circular", name: "Circular", note: "Rounded blue profile header and airy content", tag: "Creative", color: "#315f96" },
  { id: "modern", name: "Modern", note: "Warm rust sidebar with strong section labels", tag: "Popular", color: "#98402f" },
  { id: "luxe", name: "Luxe", note: "Editorial whitespace and understated taupe", tag: "Premium", color: "#b9a39a" },
  { id: "classic", name: "Classic", note: "Straightforward black-and-white structure", tag: "ATS-friendly", color: "#454545" },
  { id: "casual", name: "Casual", note: "Fresh green profile column and soft details", tag: "Friendly", color: "#71a98b" },
  { id: "horizontal", name: "Horizontal", note: "Blue top banner with balanced two-column feel", tag: "Clean", color: "#2e6fa5" },
  { id: "vertical", name: "Vertical Timeline", note: "Burgundy sidebar and a connected career timeline", tag: "Reference style", color: "#920b36" },
  { id: "atelier", name: "Atelier", note: "Warm editorial design with confident type", tag: "Editorial", color: "#a84f36" },
  { id: "swiss", name: "Swiss Grid", note: "Precise alignment and quiet hierarchy", tag: "Structured", color: "#d04b32" },
  { id: "folio", name: "Folio", note: "A refined side rail for a fuller profile", tag: "Profile-led", color: "#263f49" },
  { id: "signal", name: "Signal", note: "High-contrast design for digital roles", tag: "Technology", color: "#2457a6" },
  { id: "monogram", name: "Monogram", note: "Elegant typography with a classic rhythm", tag: "Timeless", color: "#675044" },
  { id: "gridline", name: "Gridline", note: "Compact, information-dense and composed", tag: "Compact", color: "#3d5148" },
];

// The left-hand editor column is ordered the same way as the resume document:
// dragging a section panel moves it in the preview and the exported PDF.
// Skills and languages are edited together but occupy two document slots.
const FORM_BLOCK_OF = {
  profile: "profile", experience: "experience", education: "education", projects: "projects",
  skills: "skillsLang", languages: "skillsLang", certificates: "certificates",
  interests: "interests", achievements: "achievements",
};
const FORM_BLOCK_ENTRIES = { skillsLang: ["skills", "languages"] };
const ALL_FORM_BLOCKS = ["profile", "experience", "education", "projects", "skillsLang", "certificates", "interests", "achievements"];
const FORM_BLOCK_TITLES = {
  profile: "Personal details", experience: "Work experience", education: "Education", projects: "Projects",
  skillsLang: "Skills and languages", certificates: "Certifications", interests: "Hobbies and interests", achievements: "Achievements",
};

function formBlockOrder(sectionOrder) {
  const seen = new Set();
  const blocks = [];
  (sectionOrder || []).forEach((id) => {
    const block = FORM_BLOCK_OF[id];
    if (block && !seen.has(block)) { seen.add(block); blocks.push(block); }
  });
  ALL_FORM_BLOCKS.forEach((block) => { if (!seen.has(block)) blocks.push(block); });
  return blocks;
}

const RB_DND_TYPE = "application/x-rb-reorder";

// Shared reorder helper for drag-and-drop and the ↑/↓ fallbacks.
function moveArrayIndex(list, from, to) {
  const next = [...list];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

const NAV_ITEMS = [
  { id: "dashboard", label: "Overview", icon: "grid" },
  { id: "resumes", label: "My resumes", icon: "user" },
  { id: "templates", label: "Templates", icon: "spark" },
  { id: "feedback", label: "Feedback", icon: "chat" },
];

const HOW_IT_WORKS = [
  { step: "01", title: "Start free, no sign-up", text: "Open the studio and start typing — or import a PDF, DOCX, TXT or JSON backup. Your existing resume becomes editable in seconds." },
  { step: "02", title: "Shape it in a live preview", text: "Every field updates the document in real time. Switch between 16 professional templates, adjust accent colors, typography, spacing, photo and section order." },
  { step: "03", title: "Match the role, then export", text: "Paste a job description to compare keywords, refine your language, then export a clean, selectable-text PDF — straight from your browser." },
];

const FEATURES = [
  { icon: "bolt", title: "Live WYSIWYG editing", text: "The preview is the document. What you see while editing is exactly what recruiters receive — no guessing, no surprise re-flows." },
  { icon: "spark", title: "16 designer templates", text: "Corporate, editorial, timeline and sidebar layouts. Each template is fully editable — colors, fonts, photo shape, sidebar width and section order." },
  { icon: "shield", title: "Private by design", text: "Your resume never leaves this device. Drafts live in your browser's local storage — nothing is uploaded, tracked or sold." },
  { icon: "search", title: "Job-description keyword match", text: "Paste any job ad to surface the terms worth adding — compared against your resume by AI when available, locally otherwise." },
  { icon: "arrow", title: "Import what you have", text: "Bring in PDF, DOCX, TXT or JSON backups — the parsed resume loads straight into the editor." },
  { icon: "check", title: "Selectable-text PDF export", text: "Export through the browser's print engine produces a real, machine-readable A4 document — friendly to applicant tracking systems." },
];

const FAQ_ITEMS = [
  { q: "Is this resume builder really free?", a: "Yes — completely. You can create, edit, switch templates and export a PDF without an account, a trial or a watermark. NovexaHub offers it as a free tool alongside its studio services." },
  { q: "Where is my resume data stored?", a: "Only in your browser's local storage on this device. Nothing is sent to NovexaHub servers. To move between devices, use the editable JSON backup export, then import it elsewhere." },
  { q: "Can I import my existing resume?", a: "Yes. Upload a text-based PDF, DOCX or TXT file, or a NovexaHub JSON backup. The import is parsed locally and loads straight into the editor." },
  { q: "Will the exported PDF work with ATS software?", a: "The PDF keeps real, selectable text in a clean reading order with standard section headings — the qualities applicant tracking systems rely on. No tool can guarantee a specific ATS score, but this structure is built to parse cleanly." },
  { q: "How does the keyword tool work?", a: "Paste a job description in the editor's Keywords panel and the studio extracts skill and requirement terms, then compares them against your resume. When AI is configured it runs through our server-side Gemini integration (your key is never exposed); otherwise a local analyser handles it in your browser." },
  { q: "Can I add a photo to my resume?", a: "Yes — most templates support a profile photo with circle, rounded or square framing, placed in the header or sidebar. Photos are resized locally before they are stored." },
  { q: "Do I need an internet connection?", a: "Once the page is loaded, the editor works offline. Import parsers for PDF and Word files load on demand from a CDN, so those two formats need a connection the first time you use them." },
  { q: "Can I keep more than one resume?", a: "Yes — the workspace holds multiple resumes, each with its own template and design settings. Tailor a version per role and switch between them instantly." },
];

const emptyExperience = { role: "", company: "", location: "", start: "", end: "", details: "", link: "", links: [] };
const emptyEducation = { degree: "", school: "", location: "", start: "", end: "", details: "", level: "", gpa: "", gpaScale: "", marks: "", totalMarks: "", grade: "" };
const emptyProject = { name: "", role: "", link: "", links: [], details: "" };
const emptyCertificate = { name: "", issuer: "", date: "", link: "", links: [] };

const TEMPLATE_PREVIEW = starterResume("template-preview");

const EDITOR_VIEWS = new Set(["dashboard", "resumes", "templates", "editor"]);

const inputCls =
  "w-full rounded-xl border border-black/10 bg-white px-3.5 py-2.5 text-sm text-ink outline-none transition placeholder:text-neutral-400 focus:border-[#c45c3a]/60 focus:ring-2 focus:ring-[#c45c3a]/15";
const selectCls =
  "w-full rounded-xl border border-black/10 bg-white px-3 py-2.5 text-sm text-ink outline-none transition focus:border-[#c45c3a]/60";
const btnPrimary =
  "inline-flex items-center justify-center gap-2 rounded-full bg-[#16110e] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#2a221c] pressable";
const btnAccent =
  "inline-flex items-center justify-center gap-2 rounded-full bg-[#c45c3a] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#a14b30] pressable";
const btnGhost =
  "inline-flex items-center justify-center gap-2 rounded-full border border-black/15 bg-white px-4 py-2.5 text-sm font-semibold text-ink transition hover:border-[#c45c3a]/50 hover:text-[#a14b30] pressable";
const btnSmall =
  "inline-flex items-center justify-center gap-1.5 rounded-full border border-black/10 bg-white px-3 py-1.5 text-xs font-semibold text-ink/80 transition hover:border-[#c45c3a]/40 hover:text-[#a14b30] pressable";

function withTimeout(promise, ms, fallback) {
  return Promise.race([
    promise,
    new Promise((resolve) => setTimeout(() => resolve(fallback), ms)),
  ]);
}

function loadScript(src, id, globalName) {
  return new Promise((resolve, reject) => {
    if (typeof window !== "undefined" && window[globalName]) { resolve(window[globalName]); return; }
    const prior = document.getElementById(id);
    if (prior) {
      if (prior.dataset.failed) prior.remove();
      else {
        prior.addEventListener("load", () => window[globalName] ? resolve(window[globalName]) : reject(new Error("Document parser did not initialize.")));
        prior.addEventListener("error", () => { prior.dataset.failed = "1"; prior.remove(); reject(new Error("Could not load document parser.")); });
        return;
      }
    }
    const script = document.createElement("script");
    script.id = id;
    script.src = src;
    script.async = true;
    script.onload = () => window[globalName] ? resolve(window[globalName]) : reject(new Error("Document parser did not initialize."));
    script.onerror = () => { script.remove(); reject(new Error("Could not load the document parser. Check your internet connection and retry.")); };
    document.head.appendChild(script);
  });
}

async function pdfImageObjectToDataUrl(image) {
  if (!image) return "";
  const width = Number(image.width || image.bitmap?.width || 0);
  const height = Number(image.height || image.bitmap?.height || 0);
  if (!width || !height || width * height < 10000) return "";
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return "";
  const drawable = image.bitmap || image;
  if (
    (typeof ImageBitmap !== "undefined" && drawable instanceof ImageBitmap) ||
    (typeof HTMLImageElement !== "undefined" && drawable instanceof HTMLImageElement) ||
    (typeof HTMLCanvasElement !== "undefined" && drawable instanceof HTMLCanvasElement)
  ) {
    context.drawImage(drawable, 0, 0, width, height);
    return canvas.toDataURL("image/jpeg", 0.88);
  }
  const data = image.data || image.bytes;
  if (!data || typeof data.length !== "number") return "";
  const rgba = new Uint8ClampedArray(width * height * 4);
  if (data.length === width * height * 4) rgba.set(data);
  else if (data.length === width * height * 3) {
    for (let source = 0, target = 0; source < data.length; source += 3, target += 4) {
      rgba[target] = data[source]; rgba[target + 1] = data[source + 1]; rgba[target + 2] = data[source + 2]; rgba[target + 3] = 255;
    }
  } else if (data.length === width * height) {
    for (let source = 0, target = 0; source < data.length; source += 1, target += 4) {
      rgba[target] = data[source]; rgba[target + 1] = data[source]; rgba[target + 2] = data[source]; rgba[target + 3] = 255;
    }
  } else return "";
  context.putImageData(new ImageData(rgba, width, height), 0, 0);
  return canvas.toDataURL("image/jpeg", 0.88);
}

function getPdfPageObject(page, objectId) {
  // Images referenced by paint ops usually resolve after a page render, but
  // some live in the shared commonObjs store or never resolve at all. Never
  // let a missing object stall the whole import.
  if (page.objs?.has?.(objectId)) {
    try { return Promise.resolve(page.objs.get(objectId)); } catch { /* fall through to async wait */ }
  }
  if (page.commonObjs?.has?.(objectId)) {
    try { return Promise.resolve(page.commonObjs.get(objectId)); } catch { /* fall through */ }
  }
  return withTimeout(new Promise((resolve) => {
    try { page.objs.get(objectId, resolve); } catch { resolve(null); }
  }), 4000, null);
}

async function extractPdfEmbeddedPhoto(documentPdf, pdfjs) {
  const imageOps = new Set([
    pdfjs.OPS.paintImageXObject,
    pdfjs.OPS.paintJpegXObject,
    pdfjs.OPS.paintInlineImageXObject,
  ].filter((value) => value !== undefined));
  const candidates = [];
  for (let pageNumber = 1; pageNumber <= documentPdf.numPages; pageNumber += 1) {
    const page = await documentPdf.getPage(pageNumber);
    // Render once so PDF.js decodes image objects before we inspect its object store.
    const renderViewport = page.getViewport({ scale: 0.25 });
    const renderCanvas = document.createElement("canvas");
    renderCanvas.width = Math.max(1, Math.ceil(renderViewport.width));
    renderCanvas.height = Math.max(1, Math.ceil(renderViewport.height));
    const renderContext = renderCanvas.getContext("2d");
    if (renderContext) {
      const task = page.render({ canvasContext: renderContext, viewport: renderViewport });
      const done = await withTimeout(task.promise.then(() => true, () => true), 8000, false);
      // A timed-out render keeps running in the background and blocks every
      // later render call on this page — cancel it so the OCR raster pass
      // is not starved by the preview.
      if (!done) { try { await task.cancel(); } catch { /* already finished */ } }
    }
    const operations = await withTimeout(page.getOperatorList(), 8000, null);
    if (!operations) continue;
    const seen = new Set();
    for (let index = 0; index < operations.fnArray.length; index += 1) {
      if (!imageOps.has(operations.fnArray[index])) continue;
      const imageArgument = operations.argsArray[index]?.[0];
      const objectId = typeof imageArgument === "string" ? imageArgument : null;
      if (objectId && seen.has(objectId)) continue;
      if (objectId) seen.add(objectId);
      try {
        const image = objectId ? await getPdfPageObject(page, objectId) : imageArgument;
        const dataUrl = await pdfImageObjectToDataUrl(image);
        if (!dataUrl) continue;
        const width = Number(image.width || image.bitmap?.width || 0);
        const height = Number(image.height || image.bitmap?.height || 0);
        const ratio = width / Math.max(1, height);
        const score = width * height - Math.abs(1 - ratio) * width * height * 0.25;
        candidates.push({ dataUrl, score });
      } catch { /* Some PDF image masks are not standalone photographs. */ }
    }
  }
  candidates.sort((a, b) => b.score - a.score);
  return candidates[0]?.dataUrl || "";
}

// tesseract.js reports words either flat under data.words or nested inside
// blocks/paragraphs/lines — read whichever shape is present.
function tesseractWords(data) {
  if (!data || typeof data !== "object") return [];
  if (Array.isArray(data.words) && data.words.length) return data.words;
  const found = [];
  (data.blocks || []).forEach((block) => (block.paragraphs || []).forEach((paragraph) => (paragraph.lines || []).forEach((line) => {
    (line.words || []).forEach((word) => found.push(word));
  })));
  if (!found.length) (data.lines || []).forEach((line) => (line.words || []).forEach((word) => found.push(word)));
  return found;
}

let tesseractWorkerPromise = null;
async function getTesseractWorker() {
  if (!tesseractWorkerPromise) {
    tesseractWorkerPromise = (async () => {
      const Tesseract = await loadScript("https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js", "rb-tesseract", "Tesseract");
      const worker = await Tesseract.createWorker("eng");
      // Sparse-text segmentation reads every text region on the page — the
      // default layout analysis discards stylized banners, colored side
      // rails and labels as "graphics", losing names and contact details.
      await worker.setParameters({ tessedit_pageseg_mode: "11" });
      // Prime the WASM engine — a fresh worker's first real recognize is the
      // one that intermittently resolves empty. A tiny warm-up read absorbs
      // lazy-init cost; its result is discarded and failures are harmless.
      try {
        await withTimeout(worker.recognize(
          "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="
        ), 15000, null);
      } catch { /* warm-up is best-effort only */ }
      return worker;
    })();
    tesseractWorkerPromise.catch(() => { tesseractWorkerPromise = null; });
  }
  return tesseractWorkerPromise;
}

// The shared worker degrades under sustained use — after enough recognize
// calls it stalls and every later page reads as empty. Imports must not
// depend on session position: each document starts on a fresh engine and a
// stalled recognize retries once on a new worker before failing.
async function terminateTesseractWorker() {
  const pending = tesseractWorkerPromise;
  tesseractWorkerPromise = null;
  if (pending) {
    try {
      const worker = await pending;
      await worker?.terminate();
    } catch { /* a dead worker is already gone */ }
  }
}

const OCR_RENDER_SCALE = 2.5;
const TEXT_LAYER_MIN_CHARS = 40;

// Fraction of sampled pixels that are dark — decides whether an inverted
// (white-on-dark) OCR pass is worth running for banner/sidebar designs.
// `rows` optionally limits the sample to the top fraction of the image —
// name banners are thin strips that never move a whole-page average.
function darkPixelFraction(imageData, rows = 1) {
  const { data, width, height } = imageData;
  const rowLimit = Math.max(1, Math.floor(height * rows));
  let dark = 0;
  let sampled = 0;
  for (let y = 0; y < rowLimit; y += 4) {
    for (let x = 0; x < width; x += 4) {
      const index = (y * width + x) * 4;
      const luminance = data[index] * 0.299 + data[index + 1] * 0.587 + data[index + 2] * 0.114;
      if (luminance < 80) dark += 1;
      sampled += 1;
    }
  }
  return sampled ? dark / sampled : 0;
}

function invertCanvas(canvas, context) {
  const image = context.getImageData(0, 0, canvas.width, canvas.height);
  const data = image.data;
  for (let index = 0; index < data.length; index += 4) {
    data[index] = 255 - data[index];
    data[index + 1] = 255 - data[index + 1];
    data[index + 2] = 255 - data[index + 2];
  }
  context.putImageData(image, 0, 0);
}

// Merge a second OCR pass's words into the first: overlapping boxes keep the
// higher-confidence reading, non-overlapping words are appended.
function mergeOcrWords(primary, secondary) {
  const merged = [...primary];
  const overlap = (a, b) => {
    const x0 = Math.max(a.bbox.x0, b.bbox.x0);
    const y0 = Math.max(a.bbox.y0, b.bbox.y0);
    const x1 = Math.min(a.bbox.x1, b.bbox.x1);
    const y1 = Math.min(a.bbox.y1, b.bbox.y1);
    if (x1 <= x0 || y1 <= y0) return 0;
    const intersection = (x1 - x0) * (y1 - y0);
    const areaA = (a.bbox.x1 - a.bbox.x0) * (a.bbox.y1 - a.bbox.y0);
    const areaB = (b.bbox.x1 - b.bbox.x0) * (b.bbox.y1 - b.bbox.y0);
    return intersection / Math.max(1, Math.min(areaA, areaB));
  };
  secondary.forEach((word) => {
    let best = null;
    let bestScore = 0;
    for (const existing of merged) {
      const score = overlap(existing, word);
      if (score > bestScore) { bestScore = score; best = existing; }
    }
    if (!best || bestScore < 0.35) merged.push(word);
    else if ((word.confidence || 0) > (best.confidence || 0)) Object.assign(best, word);
  });
  return merged;
}

// Rasterize a PDF page and OCR it, returning pdf.js-style positioned items.
// `withHeaderPass` adds a high-resolution read of the top band — only page 1
// carries the name/contact region worth the extra recognize call.
async function ocrPdfPageItems(page, viewport, onProgress, withHeaderPass = false) {
  const scale = Math.min(OCR_RENDER_SCALE, 4200 / Math.max(1, viewport.width), 6000 / Math.max(1, viewport.height));
  const renderViewport = page.getViewport({ scale });
  let canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.ceil(renderViewport.width));
  canvas.height = Math.max(1, Math.ceil(renderViewport.height));
  let context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("Canvas is unavailable in this browser.");
  // The render must actually finish — a short timeout here resolves while
  // pdf.js keeps painting in the background and every later read sees a
  // half-drawn or blank canvas.
  // "print" intent waits for embedded image resources to fully decode — the
  // default "display" intent can resolve on a scanned page before its JPEG
  // has streamed back, yielding a resolved-but-blank canvas.
  const pageTask = page.render({ canvasContext: context, viewport: renderViewport, intent: "print" });
  const pageDone = await withTimeout(pageTask.promise.then(() => true, () => true), 90000, false);
  if (!pageDone) { try { await pageTask.cancel(); } catch { /* already finished */ } }
  // Under raster/GPU pressure the canvas can still come back blank — a near-
  // zero dark fraction on a resume page means the raster failed. pdf.js
  // forbids re-rendering into the same context, so the retry paints a fresh
  // canvas and swaps it in.
  let pixels = context.getImageData(0, 0, canvas.width, canvas.height);
  if (darkPixelFraction(pixels) < 0.0005) {
    const retryCanvas = document.createElement("canvas");
    retryCanvas.width = canvas.width;
    retryCanvas.height = canvas.height;
    const retryContext = retryCanvas.getContext("2d", { willReadFrequently: true });
    if (retryContext) {
      await new Promise((resolve) => setTimeout(resolve, 120));
      const retryTask = page.render({ canvasContext: retryContext, viewport: renderViewport, intent: "print" });
      const retryDone = await withTimeout(retryTask.promise.then(() => true, () => true), 90000, false);
      if (!retryDone) { try { await retryTask.cancel(); } catch { /* already finished */ } }
      const retryPixels = retryContext.getImageData(0, 0, canvas.width, canvas.height);
      if (darkPixelFraction(retryPixels) >= darkPixelFraction(pixels)) {
        canvas = retryCanvas;
        context = retryContext;
        pixels = retryPixels;
      }
    }
  }
  const darkFraction = darkPixelFraction(pixels);
  let worker = await withTimeout(getTesseractWorker(), 45000, null);
  if (!worker) throw new Error("The OCR engine could not be loaded.");
  // A stalled read swaps in a fresh engine and retries once — the shared
  // worker's degradation must never silently empty a page. A "successful"
  // read returning zero words is the same failure shape on a text page.
  // The engine reads a PNG data URL rather than the canvas element — tesseract
  // converts a canvas via the async toBlob raster path, which intermittently
  // yields a degenerate image that legitimately reads as zero words. A data
  // URL is validated synchronously below and decoded CPU-side by the engine.
  const read = async (image, timeoutMs) => {
    let out = await withTimeout(worker.recognize(image), timeoutMs, null).catch(() => null);
    if (out && tesseractWords(out.data).length) return out;
    // Empty or stalled reads are never silently accepted — after a short
    // settle delay they retry on a fresh engine, up to two fresh workers.
    for (let attempt = 0; attempt < 2; attempt += 1) {
      await terminateTesseractWorker();
      await new Promise((resolve) => setTimeout(resolve, 250));
      const fresh = await withTimeout(getTesseractWorker(), 45000, null);
      if (!fresh) return out;
      worker = fresh;
      const retry = await withTimeout(worker.recognize(image), timeoutMs, null).catch(() => null);
      if (retry && tesseractWords(retry.data).length) return retry;
      out = retry || out;
    }
    return out;
  };
  onProgress?.("Reading page text with OCR…");
  // A text-dense page encodes to a large PNG; a degenerate raster compresses
  // to a tiny data URL. When the pixel check said the canvas has ink but the
  // encoding is implausibly small, re-render onto a fresh canvas — pdf.js
  // rejects a second render on the same context.
  let pageImage = canvas.toDataURL("image/png");
  if (pageImage.length < 30000 && darkFraction >= 0.0005) {
    const retryCanvas = document.createElement("canvas");
    retryCanvas.width = canvas.width;
    retryCanvas.height = canvas.height;
    const retryContext = retryCanvas.getContext("2d", { willReadFrequently: true });
    if (retryContext) {
      await new Promise((resolve) => setTimeout(resolve, 120));
      const retryTask = page.render({ canvasContext: retryContext, viewport: renderViewport, intent: "print" });
      const retryDone = await withTimeout(retryTask.promise.then(() => true, () => true), 90000, false);
      if (!retryDone) { try { await retryTask.cancel(); } catch { /* already finished */ } }
      const retryImage = retryCanvas.toDataURL("image/png");
      if (retryImage.length > pageImage.length) {
        canvas = retryCanvas;
        context = retryContext;
        pixels = retryContext.getImageData(0, 0, canvas.width, canvas.height);
        pageImage = retryImage;
      }
    }
  }
  const recognized = await read(pageImage, 120000);
  if (!recognized) throw new Error("OCR timed out on this page.");
  let words = tesseractWords(recognized.data);
  const topBandDark = darkPixelFraction(pixels, 0.22);
  const invertedNeeded = darkFraction > 0.1 || topBandDark > 0.3;
  // Names and contact details live in the top band and are rendered in thin
  // or display fonts that page-scale OCR misses — re-read that region
  // upsampled, in the same polarity passes as the page.
  const headerZoom = 1.75;
  const headerBand = Math.ceil(canvas.height * 0.22);
  const headerCanvas = document.createElement("canvas");
  headerCanvas.width = Math.max(1, Math.ceil(canvas.width * headerZoom));
  headerCanvas.height = Math.max(1, Math.ceil(headerBand * headerZoom));
  const headerContext = headerCanvas.getContext("2d", { willReadFrequently: true });
  const headerWords = (data) => tesseractWords(data).map((word) => ({
    ...word,
    bbox: {
      x0: word.bbox.x0 / headerZoom,
      y0: word.bbox.y0 / headerZoom,
      x1: word.bbox.x1 / headerZoom,
      y1: word.bbox.y1 / headerZoom,
    },
  }));
  if (withHeaderPass && headerContext && headerBand > 30) {
    onProgress?.("Reading header region with OCR…");
    headerContext.drawImage(canvas, 0, 0, canvas.width, headerBand, 0, 0, headerCanvas.width, headerCanvas.height);
    const headerRead = await read(headerCanvas.toDataURL("image/png"), 60000);
    if (headerRead) words = mergeOcrWords(words, headerWords(headerRead.data).filter((word) => (word.confidence || 0) >= 45));
  }
  // Dark banners and side rails carry white-on-dark text that a single
  // polarity pass misses entirely — re-OCR the inverted raster and merge.
  if (invertedNeeded) {
    onProgress?.("Reading inverted regions with OCR…");
    invertCanvas(canvas, context);
    const inverted = await read(canvas.toDataURL("image/png"), 120000);
    // White-on-dark text that only the inverted pass sees is admitted at a
    // higher confidence bar — weak inverted reads are usually glyph noise.
    if (inverted) words = mergeOcrWords(words, tesseractWords(inverted.data).filter((word) => (word.confidence || 0) >= 50));
    if (withHeaderPass && headerContext && headerBand > 30) {
      invertCanvas(headerCanvas, headerContext);
      const headerInverted = await read(headerCanvas.toDataURL("image/png"), 60000);
      if (headerInverted) words = mergeOcrWords(words, headerWords(headerInverted.data).filter((word) => (word.confidence || 0) >= 55));
    }
  }
  // Pure-punctuation fragments are OCR noise, not text — drop the low-
  // confidence ones while keeping every alphanumeric word.
  words = words.filter((word) => /[\p{L}\p{N}]/u.test(word.text) || (word.confidence || 0) >= 40);
  if (!words.length) throw new Error(`OCR found no readable words on this page. (ink=${darkFraction.toFixed(4)} png=${pageImage.length})`);
  // Debug hook for audit tooling: page word counts are always tracked (they
  // cost nothing); full word lists only when the audit flag asks for them.
  try {
    (window.__rbOcrPageWords = window.__rbOcrPageWords || []).push(words.length);
    if (window.localStorage.getItem("rb-ocr-debug") === "words") (window.__rbOcrWords = window.__rbOcrWords || []).push(...words);
  } catch {}
  return ocrWordsToPositioned(words, viewport.height, scale);
}

async function extractDocumentText(file, onProgress) {
  const extension = file.name.split(".").pop().toLowerCase();
  if (file.size > 20 * 1024 * 1024) {
    throw new Error("This file is larger than 20 MB. Export a smaller or text-only version and try again.");
  }
  if (extension === "pdf") {
    // Reuse the shared worker — recreating per document churns WASM heaps and
    // provokes intermittent empty reads. A stalled/empty read() swaps in a
    // fresh worker and retries once, which handles degradation.
    const pdfjs = await loadScript("https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js", "rb-pdfjs", "pdfjsLib");
    pdfjs.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
    const documentPdf = await withTimeout(
      pdfjs.getDocument({ data: await file.arrayBuffer() }).promise,
      30000,
      null
    );
    if (!documentPdf) throw new Error("This PDF could not be opened. It may be corrupted or password-protected.");
    if (documentPdf.numPages > 35) {
      throw new Error("This PDF has more than 35 pages. Split it into smaller files before importing.");
    }
    const pages = [];
    const extractionWarnings = [];
    let photoDataUrl = "";
    let ocrAttempted = false;
    try { photoDataUrl = await withTimeout(extractPdfEmbeddedPhoto(documentPdf, pdfjs), 20000, ""); }
    catch { extractionWarnings.push("An embedded photo could not be extracted automatically. You can still add it in Profile photo."); }
    let columnWarningAdded = false;
    for (let pageNumber = 1; pageNumber <= documentPdf.numPages; pageNumber += 1) {
      const page = await documentPdf.getPage(pageNumber);
      const viewport = page.getViewport({ scale: 1 });
      const content = await page.getTextContent();
      const meaningfulChars = (content.items || []).reduce((sum, item) => sum + String(item?.str || "").replace(/\s/g, "").length, 0);
      let pageLines = [];
      let columnDetected = false;
      if (meaningfulChars >= TEXT_LAYER_MIN_CHARS) {
        let annotations = [];
        try {
          annotations = await page.getAnnotations({ intent: "display" });
        } catch {
          extractionWarnings.push("Some PDF hyperlink destinations could not be read. Check project and profile links after import.");
        }
        ({ lines: pageLines, columnDetected } = pdfPageToLines(content.items, annotations, viewport.width));
      } else {
        // No usable text layer — fall back to OCR on the rasterized page so
        // scanned/image-only PDFs import through the same layout pipeline.
        ocrAttempted = true;
        onProgress?.(`Page ${pageNumber} of ${documentPdf.numPages} has no text layer — running OCR…`);
        try {
          const positioned = await ocrPdfPageItems(page, viewport, onProgress, pageNumber === 1);
          ({ lines: pageLines, columnDetected } = positionedToLines(positioned, viewport.width));
          extractionWarnings.push(`Page ${pageNumber} had no text layer, so OCR was used (${positioned.length} words read). Review the imported fields carefully.`);
        } catch (error) {
          extractionWarnings.push(`Page ${pageNumber} could not be read: ${error.message || "OCR failed"}. Any text on that page is missing from the import.`);
          try { (window.__rbOcrErrors = window.__rbOcrErrors || []).push(`p${pageNumber}: ${error.message || "OCR failed"}`); } catch {}
        }
      }
      if (columnDetected && !columnWarningAdded) {
        extractionWarnings.push("This PDF appears to use columns. Columns were read separately; check the order of experience and education entries.");
        columnWarningAdded = true;
      }
      pages.push(pageLines.join("\n"));
    }
    const text = pages.join("\n\n");
    if (text.trim().length < 80) {
      return {
        text,
        pageTexts: pages,
        ocrAttempted,
        warnings: [...extractionWarnings, ocrAttempted
          ? "OCR found very little readable text. The scan may be too low quality to import — try a clearer scan or a text-based PDF."
          : "Very little selectable text was found. This PDF may be scanned, image-only or protected."],
      };
    }
    return { text, warnings: extractionWarnings, photoDataUrl, pageTexts: pages, ocrAttempted };
  }
  if (extension === "docx") {
    const mammoth = await loadScript("https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.8.0/mammoth.browser.min.js", "rb-mammoth", "mammoth");
    const arrayBuffer = await file.arrayBuffer();
    const result = await mammoth.extractRawText({ arrayBuffer });
    let photoDataUrl = "";
    try {
      if (mammoth.images?.imgElement) {
        const html = await mammoth.convertToHtml({ arrayBuffer }, {
          convertImage: mammoth.images.imgElement((image) => image.read("base64").then((base64) => ({
            src: "data:" + image.contentType + ";base64," + base64,
          }))),
        });
        photoDataUrl = html.value.match(/<img[^>]+src=["'](data:image\/[^"']+)["']/i)?.[1] || "";
      }
    } catch { /* Keep text import available if the document's image cannot be decoded. */ }
    const warnings = (result.messages || []).map((message) => message.message).filter(Boolean);
    return { text: result.value || "", warnings, photoDataUrl };
  }
  if (extension === "txt") return { text: await file.text(), warnings: [] };
  throw new Error("Unsupported document type. Choose a text-based PDF, DOCX or TXT file.");
}
function ResumeSection({ title, children, className = "", sectionId }) {
  return (
    <section className={"rb-resume-section " + className} data-section={sectionId || ""}>
      <h3>{title}</h3>
      {children}
    </section>
  );
}

function ResumePreview({ resume, compact }) {
  const profile = resume.profile || {};
  const design = { ...DEFAULT_RESUME_DESIGN, ...(resume.design || {}) };
  const template = resume.template || "vertical";
  const sidebarTemplates = ["folio", "elegant", "circular", "modern", "casual", "vertical"].includes(template);
  const sidebarIdentity = template !== "vertical";
  const showPhoto = design.showPhoto && Boolean(profile.photo);
  // Templates without a side column can only place the photo in the header —
  // a stale "sidebar" value must not render a second image.
  const photoPosition = sidebarTemplates && design.photoPosition !== "header" ? "sidebar" : "header";
  const photoClass = "rb-resume-photo rb-photo-" + (design.photoShape || "circle");
  const avatarText = String(profile.fullName || "Your Name").split(/\s+/).map((part) => part[0]).filter(Boolean).slice(0, 2).join("").toUpperCase();
  // Profile links render as labelled chips (the label is clickable, the raw
  // URL stays in the title attribute) instead of long raw URLs.
  const profileLinkNodes = [
    // The portfolio field has a fixed meaning — its chip always reads
    // "Portfolio Link" instead of host-guessing (a *.vercel.app portfolio
    // must not render as "Live Demo").
    { url: profile.website, label: "Portfolio Link", fallback: "Portfolio Link" },
    { url: profile.linkedin, fallback: "LinkedIn Profile" },
    { url: profile.github, fallback: "GitHub Profile" },
  ].filter((entry) => String(entry.url || "").trim())
    .map((entry, index) => <LinkChip key={"plink-" + index} entry={entry} fallback={entry.fallback} />);
  const contactNodes = [profile.email, profile.phone, profile.location].filter(Boolean)
    .map((text, index) => <span key={"contact-" + index}>{text}</span>).concat(profileLinkNodes);
  const headerContactNodes = template === "professional"
    ? [profile.email, profile.phone].filter(Boolean).map((text, index) => <span key={"hc-" + index}>{text}</span>)
    : contactNodes;
  const professionalAsideNodes = [profile.location].filter(Boolean)
    .map((text, index) => <span key={"pa-" + index}>{text}</span>).concat(profileLinkNodes);

  const sectionNodes = {
    profile: profile.summary ? (
      <ResumeSection key="profile" sectionId="profile" title="Profile" className="rb-profile-section">
        <p>{profile.summary}</p>
      </ResumeSection>
    ) : null,
    experience: resume.experience?.length ? (
      <ResumeSection key="experience" sectionId="experience" title={template === "vertical" ? "Professional Experience" : "Experience"} className="rb-experience-section">
        {resume.experience.map((item, index) => (
          <div className="rb-resume-entry" key={"work-" + index}>
            <div className="rb-resume-entry-top">
              <strong>{item.role || "Role"}</strong>
              <span>{[item.start, item.end].filter(Boolean).join(" – ")}</span>
            </div>
            <div className="rb-resume-subline">{[item.company, item.location].filter(Boolean).join(" · ")}</div>
            {itemLinks(item).length ? (
              <div className="rb-resume-links">{itemLinks(item).map((entry, linkIndex) => <LinkChip key={"xlink-" + linkIndex} entry={entry} fallback="Company Website" />)}</div>
            ) : null}
            {item.details ? <p>{item.details}</p> : null}
          </div>
        ))}
      </ResumeSection>
    ) : null,
    education: resume.education?.length ? (
      <ResumeSection key="education" sectionId="education" title="Education" className="rb-education-section">
        {resume.education.map((item, index) => (
          <div className="rb-resume-entry" key={"edu-" + index}>
            <div className="rb-resume-entry-top">
              <strong>{item.degree || "Degree"}</strong>
              <span>{[item.start, item.end].filter(Boolean).join(" – ")}</span>
            </div>
            <div className="rb-resume-subline">{[item.school, item.location].filter(Boolean).join(" · ")}</div>
            {educationMeta(item).length ? <div className="rb-resume-subline">{educationMeta(item).join(" · ")}</div> : null}
            {item.details ? <p>{item.details}</p> : null}
          </div>
        ))}
      </ResumeSection>
    ) : null,
    projects: resume.projects?.some((item) => item.name || item.details) ? (
      <ResumeSection key="projects" sectionId="projects" title="Projects" className="rb-projects-section">
        {resume.projects.filter((item) => item.name || item.details).map((item, index) => (
          <div className="rb-resume-entry" key={"project-" + index}>
            <div className="rb-resume-entry-top"><strong>{item.name}</strong><span>{item.role}</span></div>
            {itemLinks(item).length ? (
              <div className="rb-resume-links">{itemLinks(item).map((entry, linkIndex) => <LinkChip key={"plink-" + linkIndex} entry={entry} fallback="Live Project" />)}</div>
            ) : null}
            {item.details ? <p>{item.details}</p> : null}
          </div>
        ))}
      </ResumeSection>
    ) : null,
    skills: resume.skills?.filter(Boolean).length ? (
      <ResumeSection key="skills" sectionId="skills" title="Skills" className="rb-skills-section">
        <div className="rb-resume-skill-list">
          {dedupeTerms(resume.skills).map((skill, index) => <span key={skill + "-" + index}>{skill}</span>)}
        </div>
      </ResumeSection>
    ) : null,
    certificates: resume.certificates?.some((item) => item.name) ? (
      <ResumeSection key="certificates" sectionId="certificates" title="Certifications" className="rb-certificates-section">
        {resume.certificates.filter((item) => item.name).map((item, index) => (
          <div className="rb-resume-entry" key={"cert-" + index}>
            <div className="rb-resume-entry-top"><strong>{item.name}</strong><span>{item.date}</span></div>
            <div className="rb-resume-subline">{item.issuer}</div>
            {itemLinks(item).length ? (
              <div className="rb-resume-links">{itemLinks(item).map((entry, linkIndex) => <LinkChip key={"clink-" + linkIndex} entry={entry} fallback="Certification Link" />)}</div>
            ) : null}
          </div>
        ))}
      </ResumeSection>
    ) : null,
    languages: resume.languages?.filter(Boolean).length ? (
      <ResumeSection key="languages" sectionId="languages" title="Languages" className="rb-languages-section">
        <p>{resume.languages.filter(Boolean).join("  ·  ")}</p>
      </ResumeSection>
    ) : null,
    interests: resume.interests?.filter(Boolean).length ? (
      <ResumeSection key="interests" sectionId="interests" title="Hobbies & Interests" className="rb-interests-section">
        <p>{resume.interests.filter(Boolean).join("  ·  ")}</p>
      </ResumeSection>
    ) : null,
    achievements: resume.achievements?.filter(Boolean).length ? (
      <ResumeSection key="achievements" sectionId="achievements" title="Achievements" className="rb-achievements-section">
        <ul>{resume.achievements.filter(Boolean).map((item, index) => <li key={"achievement-" + index}>{item}</li>)}</ul>
      </ResumeSection>
    ) : null,
  };

  const defaultOrder = ["profile", "experience", "education", "projects", "skills", "certificates", "languages", "interests", "achievements"];
  const requestedOrder = Array.isArray(resume.sectionOrder) && resume.sectionOrder.length
    ? resume.sectionOrder
    : (template === "vertical" ? ["education", "experience", "projects", "profile", "skills", "certificates", "interests", "languages"] : defaultOrder);
  const orderedSections = [...new Set([...requestedOrder, ...defaultOrder])]
    .filter((sectionId) => sectionNodes[sectionId])
    .map((sectionId) => sectionNodes[sectionId]);

  const header = (
    <header className={"rb-resume-heading" + (template === "professional" ? " rb-professional-header" : "")}>
      {showPhoto && (!sidebarTemplates || photoPosition === "header") ? <img className={photoClass} src={profile.photo} alt="" /> : compact && template === "professional" ? <div className={"rb-resume-photo-placeholder " + (design.photoShape || "circle")}>{avatarText}</div> : null}
      <div className="rb-resume-heading-copy">
        <h1>{profile.fullName || "Your Name"}</h1>
        {profile.headline ? <p className="rb-resume-headline">{profile.headline}</p> : null}
        {!sidebarTemplates ? <div className="rb-resume-contact">{headerContactNodes.map((node, index) => <span key={"hcn-" + index}>{index ? "  •  " : ""}{node}</span>)}</div> : null}
      </div>
    </header>
  );

  const sidebar = (
    <aside className={"rb-resume-sidebar" + (template === "vertical" ? " rb-vertical-sidebar" : "")}>
      {showPhoto && sidebarTemplates && photoPosition === "sidebar" ? <img className={photoClass + " rb-sidebar-photo"} src={profile.photo} alt="" /> : compact && sidebarTemplates && photoPosition === "sidebar" ? <div className={"rb-resume-photo-placeholder rb-sidebar-photo " + (design.photoShape || "circle")}>{avatarText}</div> : null}
      {sidebarIdentity ? <>
        <h2>{profile.fullName || "Your Name"}</h2>
        {profile.headline ? <p className="rb-sidebar-role">{profile.headline}</p> : null}
      </> : null}
      {contactNodes.length ? (
        <div className="rb-sidebar-contact">
          {contactNodes.map((node, index) => <span key={"sc-" + index}>{node}</span>)}
        </div>
      ) : null}
      {resume.languages?.filter(Boolean).length ? (
        <div className="rb-sidebar-block rb-sidebar-languages"><h3>Languages</h3><ul>{resume.languages.filter(Boolean).map((language, index) => <li key={index}>{language}</li>)}</ul></div>
      ) : null}
      {resume.skills?.filter(Boolean).length ? (
        <div className="rb-sidebar-block rb-sidebar-skills"><h3>{template === "vertical" ? "Software & Skills" : "Core Skills"}</h3><ul>{dedupeTerms(resume.skills).map((skill, index) => <li key={index}>{skill}</li>)}</ul></div>
      ) : null}
      {resume.interests?.filter(Boolean).length && template !== "vertical" ? (
        <div className="rb-sidebar-block"><h3>Interests</h3><p>{resume.interests.join(" · ")}</p></div>
      ) : null}
    </aside>
  );

  const style = {
    "--resume-accent": resume.accent || "#920b36",
    "--resume-font-family": design.font === "serif" ? 'Georgia, "Times New Roman", serif' : design.font === "humanist" ? '"Trebuchet MS", Arial, sans-serif' : 'Arial, Helvetica, sans-serif',
    "--resume-font-scale": design.textSize === "small" ? "0.92" : design.textSize === "large" ? "1.08" : "1",
    "--resume-section-gap": design.spacing === "compact" ? "13px" : design.spacing === "spacious" ? "27px" : "20px",
    "--resume-sidebar-width": (Number(design.sidebarWidth) || 34) + "%",
  };
  // The professional layout keeps its two-column design but each column must
  // still follow the user's sectionOrder — reordering has to show everywhere.
  const professionalMainIds = new Set(["profile", "experience", "education", "projects", "certificates", "achievements"]);
  const professionalAsideIds = new Set(["skills", "languages", "interests"]);
  const professionalMainSections = [...new Set([...requestedOrder, ...defaultOrder])]
    .filter((id) => professionalMainIds.has(id)).map((id) => sectionNodes[id]).filter(Boolean);
  const professionalAsideSections = [...new Set([...requestedOrder, ...defaultOrder])]
    .filter((id) => professionalAsideIds.has(id)).map((id) => sectionNodes[id]).filter(Boolean);

  return (
    <article
      className={"rb-resume-sheet rb-template-" + template + " rb-font-" + design.font + " rb-density-" + design.spacing + (compact ? " rb-resume-compact" : "") + (design.sectionStyle === "block" ? " rb-sections-block" : design.sectionStyle === "minimal" ? " rb-sections-minimal" : "")}
      style={style}
    >
      {sidebarTemplates ? <>
        {sidebar}
        <div className="rb-resume-main">
          {template === "vertical" ? header : sidebarIdentity && showPhoto && photoPosition === "header" ? <div className="rb-sidebar-photo-header"><img className={photoClass} src={profile.photo} alt="" /></div> : null}
          {orderedSections}
        </div>
      </> : template === "professional" ? <>
        {header}
        <div className="rb-professional-body">
          <div className="rb-professional-main">{professionalMainSections}</div>
          <aside className="rb-professional-aside">
            <section><h3>Personal details</h3>{professionalAsideNodes.map((node, index) => <span key={"pan-" + index}>{node}</span>)}</section>
            {professionalAsideSections}
          </aside>
        </div>
      </> : <>
        {header}
        <div className="rb-resume-main">{orderedSections}</div>
      </>}
    </article>
  );
}

function Field({ label, value, onChange, placeholder, multiline, type }) {
  return (
    <label className={"block" + (multiline ? " sm:col-span-2" : "")}>
      <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.13em] text-[#6d655d]">{label}</span>
      {multiline
        ? <textarea className={inputCls} value={value || ""} onChange={(event) => onChange(event.target.value)} placeholder={placeholder || label} rows={4} />
        : <input className={inputCls} type={type || "text"} value={value || ""} onChange={(event) => onChange(event.target.value)} placeholder={placeholder || label} />}
    </label>
  );
}

// Comma-separated list input (skills, languages). A raw `value.split(",")`
// pipeline eats a trailing comma the moment it is typed — the controlled value
// rewrites without it and the next word merges ("English,Urdu" → "EnglishUrdu").
// `draft` keeps exactly what the user typed; the stored array only ever holds
// cleaned items, and it updates only when the typed items actually change.
function CommaListField({ label, value, onChange, placeholder, multiline }) {
  const [draft, setDraft] = useState(null);
  const text = draft ?? cleanCommaList(value).join(", ");
  const handle = (typed) => {
    setDraft(typed);
    const items = parseCommaList(typed);
    if (!sameCommaItems(items, value)) onChange(cleanCommaList(items));
  };
  return (
    <label className={"block" + (multiline ? " sm:col-span-2" : "")}>
      <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.13em] text-[#6d655d]">{label}</span>
      {multiline
        ? <textarea className={inputCls} value={text} onChange={(event) => handle(event.target.value)} onBlur={() => setDraft(null)} placeholder={placeholder || label} rows={4} />
        : <input className={inputCls} type="text" value={text} onChange={(event) => handle(event.target.value)} onBlur={() => setDraft(null)} placeholder={placeholder || label} />}
    </label>
  );
}

// Editable link rows for a resume item — one URL + label per row, removable,
// with an auto-suggested label shown when the user hasn't typed one. Stored as
// item.links[]; the legacy item.link string stays a " | "-joined mirror.
// `draft` keeps rows visible while a URL is being edited (a cleared URL must
// not make the row disappear mid-typing); storage only holds rows with a URL.
function LinksField({ item, onChange, fallback }) {
  const [draft, setDraft] = useState(null);
  const stored = draft ?? itemLinks(item);
  // An item with no links still shows one empty row — the first link should
  // never need an "Add link" click to appear.
  const rows = stored.length ? stored : [{ url: "", label: "" }];
  const commit = (next) => {
    setDraft(next);
    onChange(applyLinks(item, next));
  };
  const setRow = (index, key, val) => commit(rows.map((row, i) => i === index ? { ...row, [key]: val } : row));
  return (
    <div className="sm:col-span-2">
      <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.13em] text-[#6d655d]">Links</span>
      <div className="space-y-2">
        {rows.map((row, index) => {
          const check = row.url ? normalizeResumeUrl(row.url) : null;
          return (
            <div key={index} className="flex flex-col gap-1.5 sm:flex-row sm:items-start">
              <div className="min-w-0 flex-1">
                <input
                  className={inputCls + (check && !check.ok ? " border-[#c45c3a]/60" : "")}
                  value={row.url}
                  onChange={(event) => setRow(index, "url", event.target.value)}
                  onBlur={() => setDraft(null)}
                  placeholder="https://…"
                  inputMode="url"
                />
                {check && !check.ok ? <span className="mt-1 block text-[11px] text-[#a14b30]">This does not look like a valid URL — it will show as plain text in the preview.</span> : null}
              </div>
              <input
                className={inputCls + " sm:w-44"}
                value={row.label}
                onChange={(event) => setRow(index, "label", event.target.value)}
                onBlur={() => setDraft(null)}
                placeholder={row.url ? autoLinkLabel(row.url, fallback) : "Link label"}
              />
              <button type="button" onClick={() => commit(rows.filter((_, i) => i !== index))} aria-label="Remove link" className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-black/10 text-sm text-[#a14b30] hover:bg-[#f3efe8]">×</button>
            </div>
          );
        })}
      </div>
      <button type="button" onClick={() => commit([...rows, { url: "", label: "" }])} className="mt-2 rounded-lg border border-dashed border-black/15 px-3 py-1.5 text-xs font-semibold text-[#6d655d] hover:border-[#c45c3a]/40 hover:text-[#a14b30]">+ Add link</button>
      <p className="mt-1.5 text-[11px] text-muted">Leave the label blank to use the suggested one. Labels keep the original URL — clicking them opens it in a new tab.</p>
    </div>
  );
}

// A labelled link chip used in document previews. Invalid URLs render as plain
// text instead of a dead anchor.
function LinkChip({ entry, fallback }) {
  const check = normalizeResumeUrl(entry?.url);
  const text = linkLabel(entry, fallback);
  if (!check.ok) return <span>{text}</span>;
  return <a className="rb-link-chip" href={check.url} target="_blank" rel="noopener noreferrer" title={check.url}>{text}</a>;
}

// Word-level diff segments for the optimization review — changed tokens get a
// colored mark so a single swapped verb stays visible inside a long sentence.
function DiffSegments({ segments, markClass }) {
  return segments.map((segment, index) => segment.changed
    ? <mark key={index} className={markClass}>{segment.text}</mark>
    : <span key={index}>{segment.text}</span>);
}

function FormSection({ num, title, hint, open, children, headerBefore, headerAfter, className, ...rest }) {
  return (
    <details className={"rs-acc group rounded-2xl border border-black/10 bg-white" + (className || "")} open={open} {...rest}>
      <summary className="flex items-center gap-3 px-4 py-3.5">
        {headerBefore ? <span className="flex items-center" onClick={(event) => event.preventDefault()}>{headerBefore}</span> : null}
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[#f3efe8] text-[11px] font-bold text-[#a14b30]">{num}</span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold tracking-tight">{title}</span>
          <span className="block truncate text-xs text-muted">{hint}</span>
        </span>
        {headerAfter ? <span className="flex items-center gap-0.5" onClick={(event) => event.preventDefault()}>{headerAfter}</span> : null}
        <Icon name="chevron-right" className="rs-acc-caret h-4 w-4 rotate-90 text-ink/40" />
      </summary>
      <div className="border-t border-black/5 px-4 py-4">{children}</div>
    </details>
  );
}

const RESUME_SHEET_WIDTH = 794;

function useMediaQuery(query) {
  const [matches, setMatches] = useState(false);
  useEffect(() => {
    const media = window.matchMedia(query);
    const onChange = () => setMatches(media.matches);
    onChange();
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [query]);
  return matches;
}

/* Renders the real A4-width sheet scaled to fit its container — the preview
   is the same layout the PDF export produces, just shrunk to fit. */
function ScaledSheet({ resume }) {
  const wrapRef = useRef(null);
  const sheetRef = useRef(null);
  const [geo, setGeo] = useState(null);
  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return undefined;
    const update = () => {
      const sheet = sheetRef.current;
      const scale = Math.min(1, wrap.clientWidth / RESUME_SHEET_WIDTH);
      setGeo({ scale, height: Math.ceil((sheet ? sheet.offsetHeight : 1122) * scale) });
    };
    update();
    if (typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(update);
    observer.observe(wrap);
    if (sheetRef.current) observer.observe(sheetRef.current);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={wrapRef} className="rb-scaled-canvas" style={geo ? { height: geo.height } : undefined}>
      <div ref={sheetRef} className="rb-scaled-sheet" style={geo ? { transform: `scale(${geo.scale})` } : { opacity: 0 }}>
        <ResumePreview resume={resume} />
      </div>
    </div>
  );
}

/* Shared "design library" dock — used by the desktop preview column and the
   full-screen mobile preview sheet. */
function PreviewTemplateDock({ resume, stripRef, onClose, onApply, bottomClass }) {
  return (
    <section className={"rb-preview-template-dock absolute inset-x-2 z-20 overflow-hidden rounded-t-2xl border border-black/10 bg-white/95 shadow-[0_-8px_30px_rgba(22,17,14,0.14)] backdrop-blur " + (bottomClass || "bottom-12")} aria-label="Choose a resume template">
      <div className="flex items-center justify-between gap-3 px-4 pb-1.5 pt-3">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#a39a8d]">Design library</p>
          <p className="truncate text-xs font-semibold text-[#6d655d]">{TEMPLATE_OPTIONS.length} templates · select to apply instantly</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Close template selector" className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-black/10 bg-white text-base leading-none text-ink/60 hover:border-[#c45c3a]/40">×</button>
      </div>
      <div className="rb-preview-template-strip rs-xscroll flex snap-x gap-2.5 overflow-x-auto px-4 pb-3.5 pt-1" ref={stripRef}>
        {TEMPLATE_OPTIONS.map((template) => {
          const sideTemplate = ["elegant", "circular", "modern", "casual", "vertical", "folio"].includes(template.id);
          const previewResume = {
            ...resume,
            template: template.id,
            accent: template.color,
            design: {
              ...DEFAULT_RESUME_DESIGN,
              ...(resume.design || {}),
              photoPosition: sideTemplate ? "sidebar" : "header",
            },
            sectionOrder: template.id === "vertical"
              ? ["education", "experience", "projects", "profile", "skills", "certificates", "interests", "languages"]
              : resume.sectionOrder,
          };
          const selected = resume.template === template.id;
          return (
            <button
              type="button"
              key={template.id}
              data-template-id={template.id}
              className={
                "rb-preview-template-card w-[118px] shrink-0 snap-center overflow-hidden rounded-xl border-2 bg-white p-1.5 text-center transition " +
                (selected ? "selected border-[#c45c3a] shadow-[0_4px_16px_rgba(196,92,58,0.18)]" : "border-transparent hover:border-[#c45c3a]/40")
              }
              onClick={() => onApply(template.id)}
              aria-pressed={selected}
              title={"Apply " + template.name + " template"}
            >
              <div className="rb-preview-template-thumb flex h-[104px] items-start justify-center overflow-hidden rounded-lg bg-[#ece8df] pt-1.5">
                <ResumePreview resume={previewResume} compact />
              </div>
              <span className="mt-1.5 block truncate px-1 text-[11px] font-bold">{template.name}</span>
              <span className={"block truncate px-1 pb-0.5 text-[10px] " + (selected ? "font-bold text-[#a14b30]" : "text-muted")}>{selected ? "✓ Applied" : template.tag}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

export default function ResumeBuilder() {
  const [resumes, setResumes] = useState([starterResume()]);
  const [activeId, setActiveId] = useState("starter");
  const [view, setView] = useState("dashboard");
  const [mounted, setMounted] = useState(false);
  const [toast, setToast] = useState("");
  const [showImport, setShowImport] = useState(false);
  const [showDesignPanel, setShowDesignPanel] = useState(false);
  const [showPreviewTemplates, setShowPreviewTemplates] = useState(false);
  const previewTemplateStripRef = useRef(null);
  const isNarrowViewport = useMediaQuery("(max-width: 900px)");
  const [mobilePreviewOpen, setMobilePreviewOpen] = useState(false);
  const [importText, setImportText] = useState("");
  const [feedbackNudge, setFeedbackNudge] = useState(false);
  const [feedbackRequired, setFeedbackRequired] = useState(false);
  const [jobDescription, setJobDescription] = useState("");
  const [replaceReview, setReplaceReview] = useState(false);
  const [optimizeReview, setOptimizeReview] = useState(false);
  const [optimizeSelected, setOptimizeSelected] = useState(null); // Set<changeId>
  const [optimizePlacements, setOptimizePlacements] = useState({}); // gapTerm → "skills" | "proj-<i>"
  const [optimizeBackup, setOptimizeBackup] = useState(null); // { id, snapshot }
  const [optimizeResult, setOptimizeResult] = useState(null); // post-apply report
  const pendingKwRefresh = useRef(false); // re-analyze once updated text lands
  const [kwAnalysis, setKwAnalysis] = useState(null);
  const [kwBusy, setKwBusy] = useState(false);
  const [dragSrc, setDragSrc] = useState(null); // { list: "formBlocks" | <array field>, index }
  const [dragDst, setDragDst] = useState(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);
  const photoRef = useRef(null);
  const appRef = useRef(null);
  const kwSeq = useRef(0);

  const current = resumes.find((resume) => resume.id === activeId) || resumes[0];
  const profile = current?.profile || {};
  const currentDesign = { ...DEFAULT_RESUME_DESIGN, ...(current?.design || {}) };
  const currentSectionOrder = [...(Array.isArray(current?.sectionOrder) && current.sectionOrder.length ? current.sectionOrder : DEFAULT_SECTION_ORDER)];

  // Plain-text resume representation — used for local keyword matching and as
  // the resume payload sent to the keyword-analysis API.
  const resumePlainText = useMemo(() => {
    if (!current) return "";
    const p = current.profile || {};
    const flat = (items, keys) => (items || []).map((item) => keys.map((k) => item[k]).filter(Boolean).join(" "));
    return [
      p.fullName, p.headline, p.email, p.phone, p.location, p.website, p.linkedin, p.github, p.summary,
      ...flat(current.experience, ["role", "company", "location", "start", "end", "details"]),
      ...flat(current.education, ["degree", "school", "location", "start", "end", "details"]),
      ...flat(current.projects, ["name", "role", "link", "details"]),
      ...flat(current.certificates, ["name", "issuer", "date", "link"]),
      ...(current.skills || []), ...(current.languages || []), ...(current.interests || []), ...(current.achievements || []),
    ].filter(Boolean).join("\n");
  }, [current]);
  const resumePlainRef = useRef("");
  useEffect(() => { resumePlainRef.current = resumePlainText; }, [resumePlainText]);

  // Instant local analysis — always available, replaced by the API result.
  // Same engine the API's local fallback uses, so results stay consistent.
  const localEntries = useMemo(() => analyzeJobDescription(jobDescription), [jobDescription]);

  // Below ~15 words a JD is treated as "not pasted yet": no API call and any
  // stale analysis from a previous JD is ignored.
  const jdTooShort = jobDescription.trim().split(/\s+/).filter(Boolean).length < 15;
  const kwResult = jdTooShort ? null : kwAnalysis;
  const kwSuggestions = kwResult?.suggestions || [];
  const kwSource = kwResult ? kwResult.source : "local";

  // Canonical JD entries — ONE term set for the whole panel. API surface
  // forms resolve onto engine canonicals; without an API result the local
  // engine entries are the universe. Everything downstream (chips, counts,
  // replace plan, optimize plan) reads this same set.
  const jdEntriesResolved = useMemo(() => {
    const apiTerms = kwResult
      ? [...(kwResult.jdKeywords || []), ...(kwResult.matchedKeywords || []), ...(kwResult.missingKeywords || [])]
      : [];
    return resolveJdEntries(apiTerms.length ? apiTerms : localEntries.map((e) => e.term), kwResult?.keywordDetails || [], localEntries);
  }, [kwResult, localEntries]);

  // Single source of truth for every displayed number:
  // total unique JD keywords === matched + missing, matched live against the
  // CURRENT resume text so post-optimization counts are never stale.
  const jdStats = useMemo(() => {
    const { matched, missing } = matchKeywordsToResume(jdEntriesResolved, resumePlainText);
    return { total: jdEntriesResolved.length, matched: matched.map((e) => e.term), missing: missing.map((e) => e.term) };
  }, [jdEntriesResolved, resumePlainText]);
  const matchedKeywords = jdStats.matched;
  const missingKeywords = jdStats.missing;

  // term → {category, priority} for badges and priority ordering — keyed by
  // canonical term so API surface forms and engine entries agree.
  const kwDetails = useMemo(() => {
    const map = new Map();
    jdEntriesResolved.forEach((e) => map.set(e.term, e));
    (kwResult?.keywordDetails || []).forEach((d) => { const c = d?.term && canonicalTerm(d.term); if (c && !map.has(c)) map.set(c, d); });
    return map;
  }, [jdEntriesResolved, kwResult]);
  const PRIORITY_ORDER = { critical: 0, high: 1, medium: 2, nice: 3 };
  const missingByPriority = useMemo(
    () => [...missingKeywords].sort((a, b) => (PRIORITY_ORDER[kwDetails.get(a)?.priority] ?? 4) - (PRIORITY_ORDER[kwDetails.get(b)?.priority] ?? 4)),
    [missingKeywords, kwDetails],
  );

  // Keywords detected in the live resume — what an ATS scanner would see:
  // explicit skills + saved keywords + terms the engine extracts from the
  // full resume text. Sorted with JD-matched terms first.
  const resumeKeywordsLive = useMemo(() => {
    const map = new Map(); // canonical → display chip
    const put = (t, saved, ev, area, sub) => {
      const display = displayTerm(String(t || "").trim());
      if (display.length < 2) return;
      const key = canonicalTerm(display);
      if (!map.has(key)) map.set(key, { term: display, saved, ev, area, sub: sub || keywordSub(display) });
    };
    // Engine extraction over every resume section — each term carries its
    // evidence line, source area and fine-grained subcategory.
    extractResumeKeywords(current).entries.forEach((e) => put(e.term, false, e.evidence, (e.areas || [e.area])[0], e.sub));
    // The user's own skill entries count too — label prefixes ("AI: X") are
    // stripped and canonical keys collapse duplicates of extracted terms.
    // The user's own skill entries count too — label prefixes ("AI: X") are
    // stripped, parentheses dropped ("Firebase (Auth, Firestore)"), and
    // compound names split ("Git/GitHub"). Fragments that resolve to nothing
    // ("CI", "CD" inside "CI/CD") are skipped — the extracted canonical chip
    // already represents them; unknown standalone skills keep their chip.
    (current?.skills || []).forEach((t) => {
      const cleaned = stripSkillLabel(t);
      const compound = /\//.test(cleaned);
      cleaned.split(/\s+\/\s+|\s*[·,/]\s*/).forEach((part) => {
        const piece = part.replace(/\s*\([^)]*\)\s*/g, " ").trim();
        if (piece && (!compound || isLexiconTerm(piece))) put(piece, false);
      });
    });
    (current?.keywords || []).forEach((t) => put(t, true));
    const items = [...map.values()];
    // All normalized match-forms of JD terms the resume covers — a chip is
    // "matched" when it equals or cleanly contains one (REST APIs → apis).
    const matchForms = new Set();
    matchedKeywords.forEach((t) => termVariants(t).forEach((v) => matchForms.add(v)));
    const isMatched = (term) => {
      const norm = normalizeTermText(term);
      return [...matchForms].some((v) => norm === v || norm.includes(" " + v) || norm.startsWith(v + " ") || norm.endsWith(" " + v) || v.includes(" " + norm) || v.startsWith(norm + " ") || v.endsWith(" " + norm));
    };
    const withMatch = items.map((item) => ({ ...item, matched: matchForms.size ? isMatched(item.term) : false }));
    withMatch.sort((a, b) => Number(b.matched) - Number(a.matched));
    const bySub = new Map();
    for (const item of withMatch) {
      const sub = SUBCATEGORY_ORDER.includes(item.sub) ? item.sub : "professional";
      if (!bySub.has(sub)) bySub.set(sub, []);
      bySub.get(sub).push(item);
    }
    return { flat: withMatch, grouped: SUBCATEGORY_ORDER.filter((s) => bySub.has(s)).map((s) => ({ sub: s, label: SUBCATEGORY_LABELS[s], items: bySub.get(s) })) };
  }, [current, matchedKeywords]);

  // jdKeywords — the JD-side dataset, display-formatted and priority-ordered
  // (matched first, then missing critical→nice). Never touches resume data
  // until the user explicitly confirms the replace action.
  const jdKeywordSet = useMemo(() => {
    const seen = new Set();
    const out = [];
    [...matchedKeywords, ...missingByPriority].forEach((t) => {
      const disp = displayTerm(t);
      const key = disp.toLowerCase();
      if (disp && !seen.has(key)) { seen.add(key); out.push(disp); }
    });
    return out;
  }, [matchedKeywords, missingByPriority]);

  // Review plan for replacing the resume's real Skills list with jdKeywordSet:
  // what stays (already covered), what gets added, what gets removed.
  const replacePlan = useMemo(() => {
    if (!jdKeywordSet.length) return null;
    const norm = (t) => normalizeTermText(t).replace(/[./-]+/g, " ").replace(/\s+/g, " ").trim();
    const covers = (a, b) => a === b || (" " + a + " ").includes(" " + b + " ") || (" " + b + " ").includes(" " + a + " ");
    const jdNorms = jdKeywordSet.map(norm);
    const skills = (current?.skills || []).map((s) => String(s).trim()).filter(Boolean);
    const kept = skills.filter((s) => jdNorms.some((j) => covers(j, norm(s))));
    const removed = skills.filter((s) => !jdNorms.some((j) => covers(j, norm(s))));
    const added = jdKeywordSet.filter((t) => !skills.some((s) => covers(norm(t), norm(s))));
    return { kept, removed, added, incoming: jdKeywordSet };
  }, [jdKeywordSet, current]);

  // (jdEntriesResolved moved up — it's the canonical JD term set for the
  // whole panel, not just the optimizer.)

  // Whole-resume optimization plan — rebuilt whenever the resume or the JD
  // analysis changes. Pure derivation: nothing is written to resume state
  // until the user reviews and confirms.
  const optimizePlan = useMemo(
    () => (jdEntriesResolved.length ? buildOptimizationPlan(current, jdEntriesResolved) : null),
    [current, jdEntriesResolved],
  );

  const runKeywordAnalysis = useCallback(async () => {
    const jd = jobDescription.trim();
    if (jd.split(/\s+/).filter(Boolean).length < 15) { setKwAnalysis(null); return; }
    const seq = ++kwSeq.current;
    setKwBusy(true);
    try {
      const res = await fetch("/api/resume/keywords", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobDescription: jd, resumeText: resumePlainRef.current }),
      });
      const data = await res.json().catch(() => null);
      if (seq !== kwSeq.current) return;
      if (data && data.ok) {
        setKwAnalysis(data);
        if (data.source === "gemini" || data.source === "workers_ai") trackConversion("resume_keyword_analysis");
      }
    } catch {
      // Offline or API unreachable — the instant local analysis keeps working.
    } finally {
      if (seq === kwSeq.current) setKwBusy(false);
    }
  }, [jobDescription]);

  useEffect(() => {
    if (jdTooShort) return undefined;
    const t = setTimeout(runKeywordAnalysis, 1200);
    return () => clearTimeout(t);
  }, [jdTooShort, runKeywordAnalysis]);

  // Post-optimization re-analysis — optimization writes a new resume, which
  // rebuilds resumePlainText; once it lands we re-run the JD match so chips
  // and counts reflect the updated resume, never the pre-apply snapshot.
  useEffect(() => {
    if (!pendingKwRefresh.current) return;
    pendingKwRefresh.current = false;
    resumePlainRef.current = resumePlainText;
    runKeywordAnalysis();
  }, [resumePlainText, runKeywordAnalysis]);

  useEffect(() => {
    if (!showPreviewTemplates || !previewTemplateStripRef.current) return;
    const strip = previewTemplateStripRef.current;
    const selected = strip.querySelector(".rb-preview-template-card.selected");
    if (!selected) return;
    const stripBounds = strip.getBoundingClientRect();
    const selectedLeft = selected.getBoundingClientRect().left - stripBounds.left + strip.scrollLeft;
    const left = selectedLeft - (strip.clientWidth - selected.clientWidth) / 2;
    strip.scrollTo({ left: Math.max(0, left), behavior: "smooth" });
  }, [showPreviewTemplates, current?.template]);

  useEffect(() => {
    if (!mobilePreviewOpen) return undefined;
    const onKey = (event) => { if (event.key === "Escape") setMobilePreviewOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobilePreviewOpen]);

  useEffect(() => {
    document.body.classList.toggle("rb-full-resume-editor", view === "editor" || view === "templates");
    return () => document.body.classList.remove("rb-full-resume-editor");
  }, [view]);

  // Debounced autosave with an honest status. `savedSnapshot` holds what is
  // known to be in storage — the hydration echo and no-change effect runs are
  // skipped so "Saved" only shows after a real write completes.
  const savedSnapshot = useRef({ resumes: null, activeId: null });
  const resumesRef = useRef(resumes);
  const activeIdRef = useRef(activeId);
  const saveTimer = useRef(null);
  const [saveState, setSaveState] = useState("idle"); // idle | saving | saved | failed
  useEffect(() => {
    resumesRef.current = resumes;
    activeIdRef.current = activeId;
  }, [resumes, activeId]);

  useEffect(() => {
    // Restore saved resumes and honour deep links such as ?view=editor after
    // mount, so the server-rendered page stays identical for every visitor.
    const id = window.setTimeout(() => {
      try {
        const stored = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "null");
        // v2 shape { resumes, activeId } — the plain-array v1 payload still reads.
        const list = Array.isArray(stored) ? stored : stored?.resumes;
        if (Array.isArray(list) && list.length) {
          const clean = list.map(safeResume).filter(Boolean);
          if (clean.length) {
            setResumes(clean);
            // Reopen the resume that was being edited, not blindly the first —
            // with multiple resumes this is what made edits look "unsaved".
            const storedActive = !Array.isArray(stored) && typeof stored?.activeId === "string" ? stored.activeId : "";
            const restoredActive = clean.some((resume) => resume.id === storedActive) ? storedActive : clean[0].id;
            setActiveId(restoredActive);
            savedSnapshot.current = { resumes: clean, activeId: restoredActive };
          }
        }
      } catch { /* keep the starter resume if saved data is unavailable */ }
      try {
        const requestedView = new URLSearchParams(window.location.search).get("view");
        if (requestedView && EDITOR_VIEWS.has(requestedView)) setView(requestedView);
      } catch { /* malformed query strings should not break the app */ }
      setMounted(true);
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    if (!mounted) return undefined;
    const snap = savedSnapshot.current;
    if (resumes === snap.resumes && activeId === snap.activeId) return undefined;
    setSaveState("saving");
    window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ resumes: resumesRef.current, activeId: activeIdRef.current }));
        savedSnapshot.current = { resumes: resumesRef.current, activeId: activeIdRef.current };
        setSaveState("saved");
      } catch {
        setSaveState("failed");
        setToast("Could not save to browser storage — remove a large photo or export a backup.");
      }
    }, 500);
    return () => window.clearTimeout(saveTimer.current);
  }, [resumes, activeId, mounted]);

  // Flush a pending autosave when the page is closed mid-debounce.
  useEffect(() => {
    if (!mounted) return undefined;
    const flush = () => {
      const snap = savedSnapshot.current;
      if (resumesRef.current === snap.resumes && activeIdRef.current === snap.activeId) return;
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ resumes: resumesRef.current, activeId: activeIdRef.current }));
      } catch { /* nothing more to do on unload */ }
    };
    window.addEventListener("beforeunload", flush);
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("beforeunload", flush);
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [mounted]);

  useEffect(() => {
    if (!toast) return undefined;
    const id = window.setTimeout(() => setToast(""), 3200);
    return () => window.clearTimeout(id);
  }, [toast]);

  const updateCurrent = useCallback((updater) => {
    // Resolve the target the same way `current` is rendered — by activeId with
    // a fallback to the first resume — so an id mismatch can never make edits
    // silently no-op.
    setResumes((all) => {
      const target = all.find((resume) => resume.id === activeId) || all[0];
      if (!target) return all;
      return all.map((resume) => resume.id === target.id ? updater(resume) : resume);
    });
  }, [activeId]);

  const updateProfile = (key, value) => updateCurrent((resume) => ({ ...resume, profile: { ...resume.profile, [key]: value } }));
  const updateDesign = (key, value) => updateCurrent((resume) => ({ ...resume, design: { ...DEFAULT_RESUME_DESIGN, ...(resume.design || {}), [key]: value } }));
  // Section blocks: the editor column mirrors the resume's sectionOrder, so
  // dragging a panel (or its ↑/↓ buttons) reorders the document itself.
  const formBlocks = formBlockOrder(currentSectionOrder);
  const moveSectionBlock = (from, to) => updateCurrent((resume) => {
    const order = Array.isArray(resume.sectionOrder) && resume.sectionOrder.length ? resume.sectionOrder : DEFAULT_SECTION_ORDER;
    const blocks = formBlockOrder(order);
    if (from < 0 || to < 0 || from >= blocks.length || to >= blocks.length || from === to) return resume;
    const newOrder = moveArrayIndex(blocks, from, to).flatMap((block) => FORM_BLOCK_ENTRIES[block] || [block]);
    order.forEach((id) => { if (!newOrder.includes(id)) newOrder.push(id); });
    return { ...resume, sectionOrder: newOrder };
  });
  const blockMoveBtns = (index) => (
    <span className="flex items-center gap-0.5">
      <button type="button" disabled={index === 0} onClick={() => moveSectionBlock(index, index - 1)} aria-label="Move section up" className="grid h-6 w-6 place-items-center rounded-md border border-black/10 bg-white text-[11px] disabled:opacity-30">↑</button>
      <button type="button" disabled={index === formBlocks.length - 1} onClick={() => moveSectionBlock(index, index + 1)} aria-label="Move section down" className="grid h-6 w-6 place-items-center rounded-md border border-black/10 bg-white text-[11px] disabled:opacity-30">↓</button>
    </span>
  );
  const reorderList = (section, from, to) => updateCurrent((resume) => ({
    ...resume,
    [section]: moveArrayIndex(resume[section] || [], from, to),
  }));
  const moveItemBy = (section, index, direction) => updateCurrent((resume) => {
    const items = resume[section] || [];
    const target = index + direction;
    if (target < 0 || target >= items.length) return resume;
    return { ...resume, [section]: moveArrayIndex(items, index, target) };
  });

  // HTML5 drag-and-drop shared by the section-order chips and every item card.
  // The grip is the drag source and the card is the drop target, so text
  // selection inside the inputs is unaffected. The payload travels through
  // dataTransfer — React state only drives the visual highlight.
  const beginDrag = (list, index) => (event) => {
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData(RB_DND_TYPE, list + ":" + index);
    setDragSrc({ list, index });
  };
  const overDrag = (list, index) => (event) => {
    if (!event.dataTransfer.types.includes(RB_DND_TYPE)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    if (dragSrc?.list === list && (dragDst?.list !== list || dragDst?.index !== index)) setDragDst({ list, index });
  };
  const dropDrag = (list, index) => (event) => {
    event.preventDefault();
    const [srcList, srcIndex] = (event.dataTransfer.getData(RB_DND_TYPE) || "").split(":");
    const from = Number(srcIndex);
    if (srcList === list && Number.isInteger(from) && from !== index) {
      if (list === "formBlocks") moveSectionBlock(from, index);
      else reorderList(list, from, index);
    }
    setDragSrc(null);
    setDragDst(null);
  };
  const endDrag = () => { setDragSrc(null); setDragDst(null); };
  const dndCls = (list, index) => (
    (dragSrc?.list === list && dragSrc.index === index ? " opacity-50" : "") +
    (dragDst?.list === list && dragDst.index === index && dragSrc?.index !== index ? " ring-2 ring-[#c45c3a]" : "")
  );
  const dropProps = (list, index) => ({ onDragOver: overDrag(list, index), onDrop: dropDrag(list, index) });
  const dragGrip = (list, index, label) => (
    <span
      role="button"
      tabIndex={-1}
      title={"Drag to reorder " + label}
      aria-label={"Drag to reorder " + label}
      draggable
      onDragStart={beginDrag(list, index)}
      onDragEnd={endDrag}
      className="cursor-grab select-none px-0.5 text-sm leading-none text-[#b8ada0] transition hover:text-[#c45c3a] active:cursor-grabbing"
    >⠿</span>
  );
  const moveBtns = (section, index, count, label) => (
    <span className="flex items-center gap-0.5">
      <button type="button" disabled={index === 0} onClick={() => moveItemBy(section, index, -1)} aria-label={"Move " + label + " up"} className="grid h-6 w-6 place-items-center rounded-md border border-black/10 bg-white text-[11px] disabled:opacity-30">↑</button>
      <button type="button" disabled={index === count - 1} onClick={() => moveItemBy(section, index, 1)} aria-label={"Move " + label + " down"} className="grid h-6 w-6 place-items-center rounded-md border border-black/10 bg-white text-[11px] disabled:opacity-30">↓</button>
    </span>
  );

  const applyTemplate = (templateId) => {
    const template = TEMPLATE_OPTIONS.find((item) => item.id === templateId);
    if (!template) return;
    const sideTemplate = ["elegant", "circular", "modern", "casual", "vertical", "folio"].includes(template.id);
    updateCurrent((resume) => ({
      ...resume,
      template: template.id,
      accent: template.color,
      design: {
        ...DEFAULT_RESUME_DESIGN,
        ...(resume.design || {}),
        // Keep the user's photo placement when the new template supports it;
        // only a template with no side column forces the header position.
        photoPosition: sideTemplate
          ? ((resume.design || {}).photoPosition || "sidebar")
          : "header",
      },
      // Keep the user's sectionOrder — a template switch must not silently
      // undo a custom reorder.
    }));
    setToast(template.name + " applied to your live resume.");
  };

  const updateListItem = (section, index, key, value) => updateCurrent((resume) => ({
    ...resume,
    [section]: resume[section].map((item, itemIndex) => itemIndex === index ? { ...item, [key]: value } : item),
  }));
  const updateItem = (section, index, nextItem) => updateCurrent((resume) => ({
    ...resume,
    [section]: resume[section].map((item, itemIndex) => itemIndex === index ? nextItem : item),
  }));
  const updateSimpleItem = (section, index, value) => updateCurrent((resume) => ({
    ...resume,
    [section]: (resume[section] || []).map((item, itemIndex) => itemIndex === index ? value : item),
  }));
  const addSimpleItem = (section) => updateCurrent((resume) => ({
    ...resume,
    [section]: [...(resume[section] || []), ""],
  }));
  const removeSimpleItem = (section, index) => updateCurrent((resume) => ({
    ...resume,
    [section]: (resume[section] || []).filter((_, itemIndex) => itemIndex !== index),
  }));
  const addItem = (section) => {
    const empty = section === "experience" ? emptyExperience : section === "education" ? emptyEducation : section === "projects" ? emptyProject : emptyCertificate;
    updateCurrent((resume) => ({ ...resume, [section]: [...resume[section], { ...empty }] }));
  };
  const removeItem = (section, index) => updateCurrent((resume) => ({ ...resume, [section]: resume[section].filter((_, itemIndex) => itemIndex !== index) }));

  const goToApp = (nextView) => {
    setView(nextView || "dashboard");
    appRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const createResume = () => {
    const fresh = starterResume(makeId());
    fresh.title = "Untitled resume";
    fresh.profile = { ...fresh.profile, fullName: "", headline: "", email: "", phone: "", location: "", website: "", linkedin: "", summary: "", photo: "" };
    fresh.design = { ...DEFAULT_RESUME_DESIGN };
    fresh.sectionOrder = ["education", "experience", "projects", "profile", "skills", "certificates", "interests", "languages"];
    fresh.interests = [];
    fresh.achievements = [];
    fresh.experience = [];
    fresh.education = [];
    fresh.projects = [];
    fresh.skills = [];
    fresh.languages = [];
    fresh.certificates = [];
    fresh.keywords = [];
    setResumes((all) => [fresh, ...all]);
    setActiveId(fresh.id);
    setView("editor");
    setToast("New resume created. Add your details to get started.");
    trackConversion("resume_created");
    appRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const deleteResume = (id) => {
    if (resumes.length === 1) {
      setToast("Keep at least one resume in your workspace.");
      return;
    }
    const remaining = resumes.filter((resume) => resume.id !== id);
    setResumes(remaining);
    if (activeId === id) setActiveId(remaining[0].id);
    setToast("Resume deleted from this browser.");
  };

  const exportBackup = () => {
    const blob = new Blob([JSON.stringify(current, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = (current.title || "resume").toLowerCase().replace(/[^a-z0-9]+/g, "-") + ".json";
    anchor.click();
    URL.revokeObjectURL(url);
    setToast("Editable JSON backup downloaded.");
  };

  const printResume = () => {
    if (!current) return;
    const runPrint = () => {
      if (!document.querySelector(".rb-live-preview .rb-resume-sheet")) {
        setToast("Open the editor preview before exporting a PDF.");
        return;
      }
      const previousTitle = document.title;
      let finished = false;
      const finishExport = () => {
        if (finished) return;
        finished = true;
        document.title = previousTitle || "NovexaHub Resume Studio";
        window.removeEventListener("afterprint", finishExport);
        // Print flow completed — the sheet snapshot already happened inside the
        // print dialog, so redirecting now cannot interrupt the download.
        if (!localStorage.getItem("nx_feedback_submitted")) setFeedbackRequired(true);
      };
      document.title = resumePrintTitle(profile.fullName);
      window.addEventListener("afterprint", finishExport);
      const finishTimer = window.setTimeout(finishExport, 4000); // Fallback for browsers without afterprint.
      trackConversion("resume_pdf_export");
      try {
        window.print();
      } catch {
        window.clearTimeout(finishTimer);
        window.removeEventListener("afterprint", finishExport);
        document.title = previousTitle;
        setToast("Export failed — the browser could not open the print dialog.");
      }
    };
    if (view === "editor") { runPrint(); return; }
    // The print preview only exists in the editor view — switch to it, then
    // wait for the sheet to mount instead of printing on a fixed timer.
    setView("editor");
    let attempts = 0;
    const pollForSheet = () => {
      if (document.querySelector(".rb-live-preview .rb-resume-sheet")) { runPrint(); return; }
      attempts += 1;
      if (attempts < 40) window.setTimeout(pollForSheet, 50);
      else setToast("Preview is still loading — press Export PDF again.");
    };
    pollForSheet();
  };

  const openImport = () => {
    setImportText("");
    setShowImport(true);
  };

  // Apply a parsed import straight into the active resume — no review screen.
  const applyImportedResume = (imported, report) => {
    const ready = safeResume({ ...imported, id: current.id });
    ready.title = ready.profile.fullName ? ready.profile.fullName + " — Resume" : "Imported resume";
    setResumes((all) => all.map((resume) => resume.id === activeId ? ready : resume));
    setImportText("");
    setShowImport(false);
    setView("editor");
    const reviewCount = report?.review?.length || 0;
    setToast(reviewCount
      ? `Imported resume applied. ${reviewCount} field${reviewCount > 1 ? "s" : ""} could not be detected — check the empty fields before exporting.`
      : "Imported resume applied. Review the details before exporting.");
    trackConversion("resume_import_applied");
    if (!localStorage.getItem("nx_feedback_submitted")) setFeedbackNudge(true);
  };

  const handleImportFiles = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      let imported;
      let report;
      const extension = file.name.split(".").pop().toLowerCase();
      if (extension === "json") {
        if (file.size > 10 * 1024 * 1024) throw new Error("JSON backup is larger than 10 MB. Remove large embedded images and export it again.");
        let parsed;
        try {
          parsed = JSON.parse(await file.text());
        } catch {
          throw new Error("This JSON file could not be read. Export a fresh editable backup and try again.");
        }
        const result = validateResumeJson(parsed, blankImportResume(current));
        imported = result.resume;
        report = result.report;
      } else if (["pdf", "docx", "txt"].includes(extension)) {
        const extracted = await extractDocumentText(file, setToast);
        if (!extracted.text.trim()) {
          throw new Error(extracted.ocrAttempted
            ? "OCR could not read enough text from this PDF. Try a clearer scan, a text-based PDF, DOCX or paste the text instead."
            : "No readable text was found. Use a text-based PDF, DOCX or paste the text instead.");
        }
        const result = parseTextIntoResume(extracted.text, blankImportResume(current), {
          pageTexts: extracted.pageTexts,
          ocrAttempted: extracted.ocrAttempted,
        });
        imported = result.resume;
        if (extracted.photoDataUrl) imported.profile.photo = extracted.photoDataUrl;
        report = result.report;
      } else {
        throw new Error("Unsupported file type. Use a text-based PDF, DOCX, TXT or NovexaHub JSON backup.");
      }
      if (!report?.valid) throw new Error(report?.message || "Resume details could not be extracted reliably.");
      imported.id = current.id;
      applyImportedResume(imported, report);
    } catch (error) {
      setToast(error.message || "Import failed. Check the file and try again.");
    } finally {
      setBusy(false);
      event.target.value = "";
    }
  };

  const importPastedText = () => {
    if (!importText.trim()) { setToast("Paste your resume text first."); return; }
    try {
      const result = parseTextIntoResume(importText, blankImportResume(current));
      if (!result.report.valid) throw new Error(result.report.message || "Could not identify enough resume details in the pasted text.");
      applyImportedResume(result.resume, result.report);
    } catch (error) {
      setToast(error.message || "Could not read the pasted resume text.");
    }
  };
  const handlePhoto = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) { setToast("Choose an image file."); return; }
    try {
      const image = new Image();
      const objectUrl = URL.createObjectURL(file);
      image.onload = () => {
        const canvas = document.createElement("canvas");
        const ratio = Math.min(640 / image.width, 640 / image.height, 1);
        canvas.width = Math.round(image.width * ratio);
        canvas.height = Math.round(image.height * ratio);
        canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
        updateProfile("photo", canvas.toDataURL("image/jpeg", 0.82));
        URL.revokeObjectURL(objectUrl);
        setToast("Photo added to your resume.");
      };
      image.onerror = () => { URL.revokeObjectURL(objectUrl); setToast("Could not read that image."); };
      image.src = objectUrl;
    } catch { setToast("Could not process that image."); }
    event.target.value = "";
  };

  const addKeyword = (word) => {
    const clean = String(word || "").trim().toLowerCase();
    if (!clean) return;
    updateCurrent((resume) => ({ ...resume, keywords: Array.from(new Set([...(resume.keywords || []), clean])) }));
  };

  // Replace the saved keyword list with the full JD-aligned set (matched +
  // missing), so the resume's keyword target mirrors the job description.
  const alignKeywordsToJob = () => {
    const aligned = dedupeTerms([...matchedKeywords, ...missingKeywords].map(displayTerm));
    if (!aligned.length) { setToast("Paste a job description first."); return; }
    updateCurrent((resume) => ({ ...resume, keywords: aligned }));
    setToast(aligned.length + " keywords aligned to the job description.");
  };

  // Copy JD keywords the resume does not cover into the Skills section so they
  // appear in the document itself. Only adds; never removes existing skills.
  const addMissingToSkills = () => {
    if (!missingKeywords.length) { setToast("Nothing missing — the resume already covers these terms."); return; }
    updateCurrent((resume) => ({
      ...resume,
      skills: dedupeTerms([...(resume.skills || []), ...missingKeywords.map(displayTerm)]),
    }));
    setToast(missingKeywords.length + " job-description terms added to Skills. Review them — only keep what is true.");
  };

  // Replaces the resume's real Skills list (what the preview and PDF render)
  // with the analysed JD keywords — review shows kept/added/removed first.
  const confirmReplaceKeywords = () => {
    if (!replacePlan?.incoming.length) return;
    const { added, removed, incoming } = replacePlan;
    updateCurrent((resume) => ({ ...resume, skills: dedupeTerms(incoming) }));
    setReplaceReview(false);
    setToast(`Skills replaced with ${incoming.length} JD keywords${added.length ? ` · ${added.length} added` : ""}${removed.length ? ` · ${removed.length} removed` : ""}.`);
  };

  // Whole-resume JD optimization — review first, then write to the real
  // resume object so live preview and PDF update. A snapshot keeps the
  // pre-optimization content one click away.
  const openOptimize = () => {
    if (!optimizePlan?.changes.length && !optimizePlan?.unsupported.length) { setToast("Nothing to optimize — your resume already covers this job description."); return; }
    setOptimizeSelected(new Set(optimizePlan.changes.map((c) => c.id)));
    setOptimizePlacements({});
    setOptimizeReview(true);
  };

  const toggleOptimizeChange = (id) => setOptimizeSelected((sel) => {
    const next = new Set(sel || []);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  // Resume sections an optimization change can target — for the results
  // report ("Python — Professional Summary").
  const OPT_SECTION_LABELS = { summary: "Professional Summary", headline: "Headline", experience: "Work Experience", projects: "Projects", skills: "Skills", education: "Education", certificates: "Certifications" };

  const confirmOptimize = (all) => {
    if (!optimizePlan) return;
    const ids = all ? optimizePlan.changes.map((c) => c.id) : [...(optimizeSelected || [])];
    // User-directed gap placements: term → "skills" | "proj-<i>".
    const placements = Object.entries(optimizePlacements || {})
      .filter(([, dest]) => dest)
      .map(([term, dest]) => ({ term, dest }));
    if (!ids.length && !placements.length) { setOptimizeReview(false); return; }
    setOptimizeBackup({ id: current.id, snapshot: JSON.parse(JSON.stringify(current)) });
    // Snapshot the report before the write. "Added" means a JD term surfaced
    // into the Skills list from evidence elsewhere in the resume, or a gap
    // the user explicitly placed. Writing improvements add zero keywords.
    const appliedMap = new Map(); // term → sections the change wrote it into
    optimizePlan.changes.filter((ch) => ids.includes(ch.id)).forEach((ch) => {
      (ch.terms || []).forEach((t) => {
        if (!appliedMap.has(t.term)) appliedMap.set(t.term, new Set());
        appliedMap.get(t.term).add(OPT_SECTION_LABELS[ch.section] || ch.section);
      });
    });
    const viaOf = new Map(optimizePlan.incorporable.map((c) => [c.term, c]));
    const surfacedTerms = new Set(optimizePlan.incorporated.map((c) => c.term));
    const added = [];
    for (const [term, sections] of appliedMap) {
      const c = viaOf.get(term);
      if (surfacedTerms.has(term)) added.push({ display: c?.display || term, sections: [...sections] });
    }
    const gapByTerm = new Map(optimizePlan.unsupported.map((u) => [u.term, u]));
    for (const p of placements) {
      const u = gapByTerm.get(p.term);
      if (!u) continue;
      const label = p.dest === "skills" ? "Skills" : `Projects — ${current.projects?.[parseInt(p.dest.slice(5), 10)]?.name || "Project"}`;
      added.push({ display: u.display, sections: [label] });
    }
    const claimed = new Set(placements.map((p) => p.term));
    setOptimizeResult({
      added,
      alreadyPresent: optimizePlan.incorporable
        .filter((c) => !surfacedTerms.has(c.term))
        .map((c) => ({ display: c.display, sections: [...(appliedMap.get(c.term) || [])] })),
      stillMissing: optimizePlan.unsupported.filter((u) => !claimed.has(u.term)).map((u) => u.display),
      changesApplied: ids.length,
      totalJd: jdEntriesResolved.length,
    });
    updateCurrent((resume) => applyGapPlacements(applyOptimizationPlan(resume, optimizePlan, ids), optimizePlan, placements));
    setOptimizeReview(false);
    // Drop the stale API analysis — local matching against the updated resume
    // fills in instantly, then the API re-analysis (pendingKwRefresh) lands.
    setKwAnalysis(null);
    pendingKwRefresh.current = true;
    const n = ids.length;
    const remaining = optimizePlan.unsupported.length - placements.length;
    setToast(`Resume optimized — ${n} change${n === 1 ? "" : "s"} applied${placements.length ? ` · ${placements.length} gap${placements.length === 1 ? "" : "s"} placed` : ""}${remaining > 0 ? ` · ${remaining} JD term${remaining === 1 ? "" : "s"} remain skill gaps` : ""}.`);
  };

  const undoOptimize = () => {
    if (!optimizeBackup || optimizeBackup.id !== current.id) return;
    const snapshot = optimizeBackup.snapshot;
    updateCurrent(() => snapshot);
    setOptimizeBackup(null);
    setOptimizeResult(null);
    setKwAnalysis(null);
    pendingKwRefresh.current = true;
    setToast("Original resume content restored.");
  };

  const copyKeywords = async () => {
    const text = Array.from(new Set([...matchedKeywords.map(displayTerm), ...missingKeywords.map(displayTerm), ...(current.keywords || [])])).join(", ");
    try { await navigator.clipboard.writeText(text); setToast("Keywords copied."); }
    catch { setToast("Select and copy the keyword list manually."); }
  };

  const fullMode = view === "editor" || view === "templates";
  const viewTitle = view === "dashboard" ? "Overview" : view === "resumes" ? "My resumes" : view === "templates" ? "Templates" : view === "feedback" ? "Feedback" : "Editor";

  return (
    <div className={"rb-page" + (fullMode ? " rb-full-editor" : "")}>

      {/* ─────────────── Hero ─────────────── */}
      <section className="rs-mkt relative overflow-hidden">
        <div aria-hidden className="pointer-events-none absolute -right-40 -top-40 h-[480px] w-[480px] rounded-full bg-[#c45c3a]/10 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -left-48 top-40 h-[380px] w-[380px] rounded-full bg-[#16110e]/[0.06] blur-3xl" />
        <div className="mx-auto grid grid-cols-1 max-w-7xl items-center gap-12 px-4 pb-16 pt-12 sm:px-6 lg:grid-cols-[1.02fr_.98fr] lg:px-8 lg:pb-24 lg:pt-16">
          <div>
            <Badge className="bg-[#c45c3a]/10 text-[#a14b30]">Free resume builder · no sign-up</Badge>
            <h1 className="display mt-5 max-w-2xl text-4xl leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">
              A resume that gets <em className="not-italic text-[#c45c3a]">read</em>, not skipped.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#6d655d] sm:text-lg">
              NovexaHub Resume Studio is a free, private resume builder with 16 professional templates.
              Import your existing CV, tailor it for every job description, and export a crisp,
              ATS-friendly PDF — all inside your browser.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button type="button" className={btnAccent + " px-6 py-3 text-base"} onClick={createResume}>
                Build my resume <Icon name="arrow" className="h-4 w-4" />
              </button>
              <button type="button" className={btnGhost + " px-6 py-3 text-base"} onClick={openImport}>
                Import existing resume
              </button>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-[#6d655d]">
              {["Free forever", "Live preview", "PDF & DOCX import", "Local-first privacy"].map((item) => (
                <li key={item} className="flex items-center gap-2">
                  <Icon name="check" className="h-4 w-4 text-[#a14b30]" /> {item}
                </li>
              ))}
            </ul>
          </div>

          <div className="relative hidden select-none sm:block" aria-hidden="true">
            <div className="absolute inset-6 rounded-[2rem] border border-black/[0.06] bg-[#ece7dc]" />
            <div className="rs-hero-sheet absolute -left-2 top-2 flex w-[240px] rotate-[-7deg] justify-center overflow-hidden rounded-lg opacity-75 shadow-lg ring-1 ring-black/10">
              <ResumePreview resume={{ ...TEMPLATE_PREVIEW, template: "modern", accent: "#98402f" }} compact />
            </div>
            <div className="rs-hero-sheet absolute -right-1 bottom-0 flex w-[240px] rotate-[6deg] justify-center overflow-hidden rounded-lg opacity-80 shadow-lg ring-1 ring-black/10">
              <ResumePreview resume={{ ...TEMPLATE_PREVIEW, template: "swiss", accent: "#d04b32" }} compact />
            </div>
            <div className="rs-hero-sheet relative z-10 mx-auto flex w-[280px] justify-center overflow-hidden rounded-xl shadow-2xl ring-1 ring-black/10">
              <ResumePreview resume={{ ...TEMPLATE_PREVIEW, template: "atelier", accent: "#a84f36" }} compact />
            </div>
            <div className="absolute -left-4 bottom-16 z-20 rounded-full border border-black/10 bg-white/90 px-4 py-2 text-xs font-semibold shadow-lg backdrop-blur">16 templates</div>
            <div className="absolute -right-3 top-16 z-20 rounded-full border border-black/10 bg-white/90 px-4 py-2 text-xs font-semibold shadow-lg backdrop-blur">ATS-friendly PDF</div>
          </div>
        </div>
      </section>

      {/* ─────────────── How it works ─────────────── */}
      <section className="rs-mkt border-y border-black/[0.07] bg-[#faf7f1]" id="how-it-works">
        <div className="mx-auto grid grid-cols-1 max-w-7xl gap-4 px-4 py-12 sm:grid-cols-3 sm:px-6 lg:px-8">
          {HOW_IT_WORKS.map((item) => (
            <article key={item.step} className="flex gap-4 rounded-2xl p-2 sm:flex-col sm:gap-3 sm:p-4">
              <span className="font-display text-3xl font-extrabold text-[#c45c3a]">{item.step}</span>
              <div>
                <h2 className="text-base font-semibold tracking-tight">{item.title}</h2>
                <p className="mt-1.5 text-sm leading-relaxed text-[#6d655d]">{item.text}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* ─────────────── Studio workspace ─────────────── */}
      <section ref={appRef} id="resume-studio" className="rb-workspace-section mx-auto w-full max-w-7xl scroll-mt-6 px-4 py-16 sm:px-6 lg:px-8">
        <div className="rs-mkt mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <Badge className="bg-[#c45c3a]/10 text-[#a14b30]">The studio</Badge>
            <h2 className="display mt-3 text-3xl tracking-tight sm:text-4xl">Your career workspace</h2>
            <p className="mt-2 max-w-xl text-sm text-[#6d655d]">
              Drafts save automatically in this browser — pick up where you left off or start a tailored version for your next application.
            </p>
          </div>
        </div>

        <div className="rb-app-shell overflow-hidden rounded-3xl border border-black/10 bg-card shadow-[0_24px_70px_rgba(22,17,14,0.08)]">
          <div className="rb-shell-chrome flex items-center gap-3 border-b border-black/[0.07] bg-[#fbf8f2] px-4 py-2.5">
            <span className="flex gap-1.5" aria-hidden>
              <i className="h-2.5 w-2.5 rounded-full bg-[#e4a192] not-italic" />
              <i className="h-2.5 w-2.5 rounded-full bg-[#e8cf8f] not-italic" />
              <i className="h-2.5 w-2.5 rounded-full bg-[#a8cdb3] not-italic" />
            </span>
            <span className="mx-auto hidden rounded-full border border-black/10 bg-white px-4 py-1 text-[11px] font-medium text-[#6d655d] sm:block">
              studio.novexahub.live/resume-builder
            </span>
            <span className="ml-auto text-[11px] font-semibold text-[#a14b30] sm:ml-0">FREE</span>
          </div>

          <div className="rb-shell-body grid grid-cols-1 lg:grid-cols-[216px_minmax(0,1fr)]">
            <aside className="rb-sidebar border-b border-black/[0.07] bg-[#f7f3ea] lg:border-b-0 lg:border-r">
              <div className="hidden items-center gap-2.5 px-5 pb-4 pt-5 lg:flex">
                <span className="grid h-8 w-8 place-items-center rounded-xl bg-[#16110e] text-sm font-extrabold text-white">N</span>
                <span className="leading-tight">
                  <span className="block text-sm font-bold tracking-tight">Resume Studio</span>
                  <span className="block text-[10px] font-semibold uppercase tracking-[0.16em] text-[#6d655d]">by NovexaHub</span>
                </span>
              </div>
              <nav className="rs-xscroll flex gap-1 overflow-x-auto px-3 py-3 lg:flex-col lg:px-4" aria-label="Resume workspace">
                {NAV_ITEMS.map((item) => {
                  const active = view === item.id || (view === "editor" && item.id === "resumes");
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setView(item.id)}
                      aria-current={active ? "page" : undefined}
                      className={
                        "flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-sm font-semibold transition " +
                        (active ? "bg-[#16110e] text-white shadow-sm" : "text-[#6d655d] hover:bg-black/[0.05] hover:text-ink")
                      }
                    >
                      <Icon name={item.icon} className="h-4 w-4" />
                      {item.label}
                    </button>
                  );
                })}
              </nav>
              <div className="mt-auto hidden p-4 lg:block">
                <div className="rounded-2xl border border-black/[0.07] bg-white p-4">
                  <p className="flex items-center gap-2 text-xs font-bold"><Icon name="shield" className="h-4 w-4 text-[#a14b30]" /> Local-first</p>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#6d655d]">Your drafts and photos stay on this device. Nothing is uploaded.</p>
                </div>
              </div>
            </aside>

            <section className="rb-main-panel min-w-0">
              <div className="rb-app-topbar flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.07] px-4 py-4 sm:px-6">
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#a39a8d]">NovexaHub · Resume Studio</p>
                  <h3 className="mt-0.5 truncate text-lg font-bold tracking-tight">{viewTitle}</h3>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button type="button" className={btnSmall} onClick={openImport}>
                    <Icon name="download" className="h-3.5 w-3.5" /> Import
                  </button>
                  <button type="button" className={btnPrimary + " !px-4 !py-1.5 text-xs"} onClick={printResume}>
                    <Icon name="upload" className="h-3.5 w-3.5" /> Export PDF
                  </button>
                </div>
              </div>

              <div className="rb-panel-body p-4 sm:p-6">
                {view === "dashboard" || view === "resumes" ? (
                  <div className="rb-dashboard-view">
                    <div className="relative overflow-hidden rounded-2xl bg-[#16110e] p-6 text-white sm:p-8">
                      <div aria-hidden className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-[#c45c3a]/30 blur-3xl" />
                      <div className="relative flex flex-wrap items-center justify-between gap-5">
                        <div className="max-w-md">
                          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#e4a192]">Your next move starts here</p>
                          <h4 className="display mt-2 text-2xl tracking-tight sm:text-3xl">Ready when you are.</h4>
                          <p className="mt-2 text-sm leading-relaxed text-white/70">Create a tailored resume for every role, or refine the one you already have.</p>
                        </div>
                        <button type="button" className={btnAccent + " shrink-0"} onClick={createResume}>
                          ＋ New resume
                        </button>
                      </div>
                    </div>

                    <div className="mt-7 flex items-center justify-between gap-3">
                      <div>
                        <h4 className="text-base font-bold tracking-tight">{view === "resumes" ? "All resumes" : "Recently edited"}</h4>
                        <p className="mt-0.5 text-xs text-muted">{resumes.length} {resumes.length === 1 ? "resume" : "resumes"} saved in this browser</p>
                      </div>
                      <button type="button" className="text-xs font-bold text-[#a14b30] hover:underline" onClick={() => setView("templates")}>Browse templates →</button>
                    </div>

                    <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                      {resumes.map((resume) => (
                        <article key={resume.id} className="card-lift overflow-hidden rounded-2xl border border-black/10 bg-white">
                          <button
                            type="button"
                            className="rb-resume-card-preview flex h-48 w-full items-start justify-center overflow-hidden bg-[#ece8df] pt-3"
                            onClick={() => { setActiveId(resume.id); setView("editor"); }}
                            aria-label={"Edit " + (resume.title || "resume")}
                          >
                            <ResumePreview resume={resume} compact />
                          </button>
                          <div className="flex items-center justify-between gap-2 px-4 py-3">
                            <div className="min-w-0">
                              <p className="truncate text-sm font-bold tracking-tight">{resume.title || "Untitled resume"}</p>
                              <p className="mt-0.5 truncate text-xs text-muted">
                                {resume.profile?.fullName || "Add your name"} · {TEMPLATE_OPTIONS.find((item) => item.id === resume.template)?.name || "Modern"}
                              </p>
                            </div>
                            <div className="flex shrink-0 gap-1">
                              <button type="button" className={btnSmall} onClick={() => { setActiveId(resume.id); setView("editor"); }}>Edit</button>
                              <button
                                type="button"
                                className="grid h-7 w-7 place-items-center rounded-full text-sm text-ink/40 transition hover:bg-red-50 hover:text-red-600"
                                onClick={() => { setActiveId(resume.id); deleteResume(resume.id); }}
                                aria-label={"Delete " + (resume.title || "resume")}
                              >×</button>
                            </div>
                          </div>
                        </article>
                      ))}
                      <button
                        type="button"
                        onClick={createResume}
                        className="grid min-h-[236px] place-items-center gap-1 rounded-2xl border-2 border-dashed border-black/15 bg-transparent p-6 text-center transition hover:border-[#c45c3a]/50 hover:bg-[#c45c3a]/[0.04]"
                      >
                        <span className="grid h-11 w-11 place-items-center rounded-full bg-[#16110e] text-xl text-white">＋</span>
                        <span className="mt-2 block text-sm font-bold">Create a new resume</span>
                        <span className="block text-xs text-muted">Start from a clean page</span>
                      </button>
                    </div>

                    <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
                      {[
                        { icon: "download", title: "Import an existing resume", sub: "PDF, DOCX, TXT or JSON backup", onClick: () => setShowImport(true) },
                      ].map((action) => (
                        <button
                          key={action.title}
                          type="button"
                          onClick={action.onClick}
                          className="group flex items-center gap-3.5 rounded-2xl border border-black/10 bg-white p-4 text-left transition hover:border-[#c45c3a]/40 hover:shadow-[0_10px_28px_rgba(22,17,14,0.07)]"
                        >
                          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#f3efe8] text-[#a14b30] transition group-hover:bg-[#c45c3a] group-hover:text-white">
                            <Icon name={action.icon} className="h-5 w-5" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-bold tracking-tight">{action.title}</span>
                            <span className="mt-0.5 block truncate text-xs text-muted">{action.sub}</span>
                          </span>
                          <Icon name="chevron-right" className="h-4 w-4 shrink-0 text-ink/30 transition group-hover:translate-x-0.5 group-hover:text-[#a14b30]" />
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}

                {view === "templates" ? (
                  <div className="rb-templates-view flex min-h-0 flex-1 flex-col overflow-y-auto">
                    <div className="flex flex-wrap items-end justify-between gap-4 px-1 pt-1">
                      <div className="max-w-lg">
                        <h4 className="display text-2xl tracking-tight">Find a format that fits your story.</h4>
                        <p className="mt-1.5 text-sm text-[#6d655d]">Each design uses editable sections and a consistent document structure. Pick one — make it yours.</p>
                      </div>
                      <div className="flex gap-2">
                        <button type="button" className={btnSmall} onClick={() => setView("editor")}>← Back to editor</button>
                        <button type="button" className={btnAccent + " !px-4 !py-1.5 text-xs"} onClick={createResume}>＋ Start from scratch</button>
                      </div>
                    </div>
                    <div className="mt-5 grid flex-1 auto-rows-max grid-cols-1 gap-4 overflow-y-auto pb-6 pr-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                      {TEMPLATE_OPTIONS.map((template) => (
                        <button
                          key={template.id}
                          type="button"
                          className={
                            "card-lift group overflow-hidden rounded-2xl border bg-white text-left " +
                            (current.template === template.id ? "border-[#c45c3a] ring-2 ring-[#c45c3a]/20" : "border-black/10")
                          }
                          onClick={() => { applyTemplate(template.id); setShowDesignPanel(true); setView("editor"); }}
                        >
                          <div className="rb-template-thumb flex h-52 items-start justify-center overflow-hidden bg-[#ece8df] pt-3">
                            <ResumePreview resume={{ ...TEMPLATE_PREVIEW, template: template.id, accent: template.color }} compact />
                          </div>
                          <div className="px-4 py-3.5">
                            <span className="inline-block rounded-full bg-[#f3efe8] px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.08em] text-[#a14b30]">{template.tag}</span>
                            <p className="mt-2 text-sm font-bold tracking-tight">{template.name}</p>
                            <p className="mt-1 text-xs leading-relaxed text-muted">{template.note}</p>
                            <p className="mt-2.5 text-xs font-bold text-[#a14b30]">{current.template === template.id ? "Selected ✓" : "Use template →"}</p>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}

                {view === "feedback" ? (
                  <div className="mx-auto max-w-2xl">
                    <div className="mb-5">
                      <h4 className="display text-2xl tracking-tight">Tell us how it went.</h4>
                      <p className="mt-1.5 text-sm text-[#6d655d]">Two minutes — what worked, what broke, what you want next.</p>
                    </div>
                    <FeedbackPanel onDone={() => setFeedbackNudge(false)} />
                  </div>
                ) : null}

                {view === "editor" ? (
                  <div className="rb-editor-view">
                    <div className="rb-editor-toolbar sticky top-0 z-20 -mx-[clamp(10px,1.8vw,26px)] flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.08] bg-[#fbf8f2]/95 px-3 py-2.5 backdrop-blur sm:px-5">
                      <div className="flex min-w-0 items-center gap-3">
                        <button
                          type="button"
                          onClick={() => setView("dashboard")}
                          className={btnSmall + " shrink-0"}
                        >
                          <Icon name="chevron-left" className="h-3.5 w-3.5" /> <span className="hidden sm:inline">All resumes</span><span className="sm:hidden">Back</span>
                        </button>
                        <input
                          className="w-[min(300px,38vw)] rounded-lg border border-transparent bg-transparent px-2 py-1.5 text-sm font-bold tracking-tight outline-none transition hover:border-black/10 focus:border-[#c45c3a]/50 focus:bg-white"
                          aria-label="Resume title"
                          value={current.title || ""}
                          onChange={(event) => updateCurrent((resume) => ({ ...resume, title: event.target.value }))}
                        />
                        <span
                          role="status"
                          aria-live="polite"
                          className={"hidden shrink-0 items-center gap-1 text-[11px] font-semibold sm:inline-flex " + (saveState === "failed" ? "text-red-600" : saveState === "saving" ? "text-ink/50" : "text-emerald-700")}
                        >
                          {saveState === "saving" ? "Saving…" : saveState === "failed" ? "Save failed — will retry on next edit" : saveState === "saved" ? "Saved" : ""}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                        <button type="button" className={btnSmall} onClick={openImport}><Icon name="download" className="h-3.5 w-3.5" /> Import</button>
                        <button type="button" className={btnSmall} onClick={() => setView("templates")}><Icon name="spark" className="h-3.5 w-3.5" /> Templates</button>
                        <button type="button" className={showDesignPanel ? btnAccent + " !px-3 !py-1.5 text-xs" : btnSmall} onClick={() => setShowDesignPanel((open) => !open)}><Icon name="filter" className="h-3.5 w-3.5" /> Customize</button>
                        <button type="button" className={btnPrimary + " !px-4 !py-1.5 text-xs"} onClick={printResume}><Icon name="upload" className="h-3.5 w-3.5" /> Export PDF</button>
                      </div>
                    </div>

                    {feedbackNudge ? (
                      <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl border border-[#c45c3a]/25 bg-[#fdf6ef] px-4 py-3">
                        <Icon name="chat" className="h-4 w-4 shrink-0 text-[#a14b30]" />
                        <p className="min-w-0 flex-1 text-sm text-[#6d4a33]">How did your resume turn out? Two minutes of feedback helps us improve the tool.</p>
                        <button type="button" className={btnAccent + " !px-3.5 !py-1.5 text-xs"} onClick={() => setView("feedback")}>Share feedback</button>
                        <button type="button" aria-label="Dismiss feedback prompt" className="text-ink/40 hover:text-ink" onClick={() => setFeedbackNudge(false)}><Icon name="close" className="h-4 w-4" /></button>
                      </div>
                    ) : null}

                    {showDesignPanel ? (
                      <section className="rb-design-panel mt-4 rounded-2xl border border-black/10 bg-white p-5">
                        <div className="flex items-start justify-between gap-4">
                          <div>
                            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#a14b30]">Live design controls</p>
                            <h4 className="mt-1 text-lg font-bold tracking-tight">Make this template yours.</h4>
                            <p className="mt-0.5 text-xs text-muted">Every change updates the preview instantly and is saved with this resume.</p>
                          </div>
                          <button type="button" onClick={() => setShowDesignPanel(false)} aria-label="Close design controls" className="grid h-8 w-8 place-items-center rounded-full border border-black/10 bg-white text-lg leading-none text-ink/60 hover:border-[#c45c3a]/40">×</button>
                        </div>
                        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                          <div className="sm:col-span-2">
                            <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.13em] text-[#6d655d]">Color palette</p>
                            <div className="flex flex-wrap items-center gap-2">
                              {["#920b36", "#303846", "#315eaa", "#85b9b4", "#98402f", "#b9a39a", "#454545", "#71a98b", "#2e6fa5", "#a84f36", "#263f49", "#675044", "#c45c3a", "#16110e"].map((color) => (
                                <button
                                  key={color}
                                  type="button"
                                  style={{ background: color }}
                                  className={"h-7 w-7 rounded-full transition pressable " + (current.accent === color ? "ring-2 ring-[#c45c3a] ring-offset-2 ring-offset-white" : "ring-1 ring-black/10")}
                                  onClick={() => updateCurrent((resume) => ({ ...resume, accent: color }))}
                                  aria-label={"Use " + color}
                                />
                              ))}
                              <label className="grid h-7 w-7 cursor-pointer place-items-center rounded-full border border-dashed border-black/25 text-sm text-ink/50" title="Choose a custom color">
                                <input type="color" className="sr-only" value={current.accent || "#920b36"} onChange={(event) => updateCurrent((resume) => ({ ...resume, accent: event.target.value }))} />
                                ＋
                              </label>
                            </div>
                          </div>
                          {(() => {
                            // Controls only render where the template can honour
                            // them — a select that changes nothing is a fake
                            // control, so unsupported layouts get it disabled.
                            const hasSideColumn = ["elegant", "circular", "modern", "casual", "vertical", "folio", "professional"].includes(current.template);
                            const effectivePhotoPosition = hasSideColumn && current.template !== "professional" ? currentDesign.photoPosition : "header";
                            return [
                              ["Typography", "font", [["sans", "Modern sans"], ["humanist", "Friendly sans"], ["serif", "Editorial serif"]]],
                              ["Text size", "textSize", [["small", "Compact"], ["normal", "Regular"], ["large", "Large"]]],
                              ["Section spacing", "spacing", [["compact", "Compact"], ["comfortable", "Comfortable"], ["spacious", "Spacious"]]],
                              ["Photo shape", "photoShape", [["circle", "Circle"], ["rounded", "Rounded"], ["square", "Square"]]],
                              ["Photo placement", "photoPosition", [["header", "Header"], ["sidebar", "Sidebar", !hasSideColumn || current.template === "professional"]], false, effectivePhotoPosition],
                              ["Sidebar width", "sidebarWidth", [["28", "Narrow · 28%"], ["32", "Balanced · 32%"], ["34", "Standard · 34%"], ["38", "Wide · 38%"]], !hasSideColumn],
                              ["Section style", "sectionStyle", [["line", "Underline"], ["block", "Color blocks"], ["minimal", "Minimal"]]],
                            ].map(([label, key, options, controlDisabled, displayValue]) => (
                              <label key={key} className="block">
                                <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.13em] text-[#6d655d]">{label}</span>
                                <select
                                  className={selectCls + (controlDisabled ? " opacity-45" : "")}
                                  value={displayValue ?? currentDesign[key]}
                                  disabled={Boolean(controlDisabled)}
                                  title={controlDisabled ? "This template has no side column" : undefined}
                                  onChange={(event) => updateDesign(key, event.target.value)}
                                >
                                  {options.map(([value, name, disabled]) => <option key={value} value={value} disabled={Boolean(disabled)}>{name}</option>)}
                                </select>
                              </label>
                            ));
                          })()}
                          <label className="flex items-center gap-2.5 self-end pb-1">
                            <input type="checkbox" className="h-4 w-4 accent-[#c45c3a]" checked={currentDesign.showPhoto} onChange={(event) => updateDesign("showPhoto", event.target.checked)} />
                            <span className="text-sm font-semibold">Show profile photo</span>
                          </label>
                        </div>
                      </section>
                    ) : null}

                    <div className="rb-editor-layout mt-4 grid grid-cols-1 gap-5 lg:grid-cols-[minmax(340px,.85fr)_minmax(0,1.15fr)]">
                      <div className="rb-fields-panel space-y-3">
                        <div className="rounded-2xl border border-black/10 bg-white p-4">
                          <div className="flex items-center justify-between gap-3">
                            <p className="text-sm font-bold">Resume content</p>
                            <p className="text-xs font-semibold text-muted">{[profile.fullName, profile.email, profile.summary].filter(Boolean).length}/3 essentials</p>
                          </div>
                          <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-black/[0.07]">
                            <div className="h-full rounded-full bg-[#c45c3a] transition-all" style={{ width: (Math.max(1, [profile.fullName, profile.email, profile.summary].filter(Boolean).length) / 3 * 100) + "%" }} />
                          </div>
                          <p className="mt-2.5 text-[11px] leading-relaxed text-muted">Drag a section by its ⠿ handle (or use ↑ ↓) to change the document order — the preview and PDF update instantly.</p>
                        </div>

                        {formBlocks.map((blockId, index) => {
                          const shell = {
                            num: String(index + 1).padStart(2, "0"),
                            className: dndCls("formBlocks", index),
                            ...dropProps("formBlocks", index),
                            headerBefore: dragGrip("formBlocks", index, FORM_BLOCK_TITLES[blockId] || "section"),
                            headerAfter: blockMoveBtns(index),
                          };
                          const sections = {
                            profile: (
                              <FormSection {...shell} title="Personal details" hint="Name, contact and profile" open>
                          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                            <Field label="Full name" value={profile.fullName} onChange={(value) => updateProfile("fullName", value)} />
                            <Field label="Professional headline" value={profile.headline} onChange={(value) => updateProfile("headline", value)} placeholder="e.g. Product Designer" />
                            <Field label="Email" value={profile.email} onChange={(value) => updateProfile("email", value)} type="email" />
                            <Field label="Phone" value={profile.phone} onChange={(value) => updateProfile("phone", value)} />
                            <Field label="City / location" value={profile.location} onChange={(value) => updateProfile("location", value)} />
                            <Field label="Portfolio link" value={profile.website} onChange={(value) => updateProfile("website", value)} />
                            <Field label="LinkedIn URL" value={profile.linkedin} onChange={(value) => updateProfile("linkedin", value)} />
                            <Field label="GitHub profile URL" value={profile.github || ""} onChange={(value) => updateProfile("github", value)} placeholder="https://github.com/your-username" />
                            <Field label="Professional summary" value={profile.summary} onChange={(value) => updateProfile("summary", value)} multiline placeholder="A focused 2–4 line introduction about your experience and strengths." />
                            <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-black/[0.08] bg-[#faf8f3] px-3.5 py-3">
                              <span className="text-[11px] font-semibold uppercase tracking-[0.13em] text-[#6d655d]">Profile photo</span>
                              <div className="flex items-center gap-2.5">
                                {profile.photo
                                  ? <img src={profile.photo} alt="Resume profile" className="h-9 w-9 rounded-full object-cover ring-1 ring-black/10" />
                                  : <span className="grid h-9 w-9 place-items-center rounded-full bg-[#efe8dd] text-base text-[#a14b30]">＋</span>}
                                <button type="button" className={btnSmall} onClick={() => photoRef.current?.click()}>{profile.photo ? "Change photo" : "Add photo"}</button>
                                {profile.photo ? <button type="button" className="text-xs font-semibold text-red-600 hover:underline" onClick={() => updateProfile("photo", "")}>Remove</button> : null}
                              </div>
                              <input ref={photoRef} type="file" accept="image/*" hidden onChange={handlePhoto} />
                            </div>
                          </div>
                              </FormSection>
                            ),
                            experience: (
                              <FormSection {...shell} title="Work experience" hint="Roles, impact and achievements">
                          <div className="space-y-3">
                            {current.experience.map((item, index) => (
                              <div key={"experience-" + index} {...dropProps("experience", index)} className={"rounded-xl border border-black/[0.08] bg-[#faf8f3] p-3.5" + dndCls("experience", index)}>
                                <div className="mb-3 flex items-center justify-between">
                                  <p className="flex items-center gap-1.5 text-xs font-bold">{dragGrip("experience", index, "experience " + (index + 1))}Position {index + 1}</p>
                                  <div className="flex items-center gap-2">
                                    {moveBtns("experience", index, current.experience.length, "experience " + (index + 1))}
                                    <button type="button" className="text-xs font-semibold text-red-600 hover:underline" onClick={() => removeItem("experience", index)}>Remove</button>
                                  </div>
                                </div>
                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                  <Field label="Job title" value={item.role} onChange={(value) => updateListItem("experience", index, "role", value)} />
                                  <Field label="Company" value={item.company} onChange={(value) => updateListItem("experience", index, "company", value)} />
                                  <Field label="Location" value={item.location} onChange={(value) => updateListItem("experience", index, "location", value)} />
                                  <div className="grid grid-cols-2 gap-3">
                                    <Field label="Start date" value={item.start} onChange={(value) => updateListItem("experience", index, "start", value)} />
                                    <Field label="End date" value={item.end} onChange={(value) => updateListItem("experience", index, "end", value)} />
                                  </div>
                                  <Field label="Achievements and responsibilities" value={item.details} onChange={(value) => updateListItem("experience", index, "details", value)} multiline />
                                  <LinksField item={item} onChange={(nextItem) => updateItem("experience", index, nextItem)} fallback="Company Website" />
                                </div>
                              </div>
                            ))}
                            <button type="button" className="w-full rounded-xl border border-dashed border-black/20 py-2.5 text-sm font-semibold text-[#a14b30] transition hover:border-[#c45c3a]/60 hover:bg-[#c45c3a]/[0.05]" onClick={() => addItem("experience")}>＋ Add experience</button>
                          </div>
                              </FormSection>
                            ),
                            education: (
                              <FormSection {...shell} title="Education" hint="Degrees and academic history">
                          <div className="space-y-3">
                            {current.education.map((item, index) => (
                              <div key={"education-" + index} {...dropProps("education", index)} className={"rounded-xl border border-black/[0.08] bg-[#faf8f3] p-3.5" + dndCls("education", index)}>
                                <div className="mb-3 flex items-center justify-between">
                                  <p className="flex items-center gap-1.5 text-xs font-bold">{dragGrip("education", index, "education " + (index + 1))}Education {index + 1}</p>
                                  <div className="flex items-center gap-2">
                                    {moveBtns("education", index, current.education.length, "education " + (index + 1))}
                                    <button type="button" className="text-xs font-semibold text-red-600 hover:underline" onClick={() => removeItem("education", index)}>Remove</button>
                                  </div>
                                </div>
                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                  <Field label="Degree / qualification" value={item.degree} onChange={(value) => updateListItem("education", index, "degree", value)} />
                                  <Field label="Institution" value={item.school} onChange={(value) => updateListItem("education", index, "school", value)} />
                                  <Field label="Location" value={item.location} onChange={(value) => updateListItem("education", index, "location", value)} />
                                  <div className="grid grid-cols-2 gap-3">
                                    <Field label="Start" value={item.start} onChange={(value) => updateListItem("education", index, "start", value)} />
                                    <Field label="End" value={item.end} onChange={(value) => updateListItem("education", index, "end", value)} />
                                  </div>
                                  <label className="block">
                                    <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.13em] text-[#6d655d]">Level</span>
                                    <select className={inputCls} value={item.level || ""} onChange={(event) => updateListItem("education", index, "level", event.target.value)}>
                                      <option value="">Auto — detect from degree</option>
                                      <option value="university">University degree (BS, MS, PhD…)</option>
                                      <option value="school">School / college (matric, intermediate…)</option>
                                    </select>
                                  </label>
                                  {educationLevel(item) === "university" ? (
                                    <div className="grid grid-cols-2 gap-3">
                                      <Field label="GPA / CGPA" value={item.gpa} onChange={(value) => updateListItem("education", index, "gpa", value)} placeholder="3.45" />
                                      <Field label="Grading scale" value={item.gpaScale} onChange={(value) => updateListItem("education", index, "gpaScale", value)} placeholder="4.0" />
                                    </div>
                                  ) : (
                                    <div className="sm:col-span-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
                                      <Field label="Marks obtained" value={item.marks} onChange={(value) => updateListItem("education", index, "marks", value)} placeholder="980" />
                                      <Field label="Total marks" value={item.totalMarks} onChange={(value) => updateListItem("education", index, "totalMarks", value)} placeholder="1100" />
                                      <label className="block">
                                        <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.13em] text-[#6d655d]">Percentage</span>
                                        <span className={inputCls + " flex items-center bg-[#f3efe8] text-[#6d655d]"}>{formatPercentage(item.marks, item.totalMarks) || "—"}</span>
                                      </label>
                                      <Field label="Grade" value={item.grade} onChange={(value) => updateListItem("education", index, "grade", value)} placeholder="A+" />
                                    </div>
                                  )}
                                  <Field label="Additional details" value={item.details} onChange={(value) => updateListItem("education", index, "details", value)} multiline />
                                </div>
                              </div>
                            ))}
                            <button type="button" className="w-full rounded-xl border border-dashed border-black/20 py-2.5 text-sm font-semibold text-[#a14b30] transition hover:border-[#c45c3a]/60 hover:bg-[#c45c3a]/[0.05]" onClick={() => addItem("education")}>＋ Add education</button>
                          </div>
                              </FormSection>
                            ),
                            projects: (
                              <FormSection {...shell} title="Projects" hint="Selected work and portfolio links">
                          <div className="space-y-3">
                            {current.projects.map((item, index) => (
                              <div key={"projects-" + index} {...dropProps("projects", index)} className={"rounded-xl border border-black/[0.08] bg-[#faf8f3] p-3.5" + dndCls("projects", index)}>
                                <div className="mb-3 flex items-center justify-between">
                                  <p className="flex items-center gap-1.5 text-xs font-bold">{dragGrip("projects", index, "project " + (index + 1))}Project {index + 1}</p>
                                  <div className="flex items-center gap-2">
                                    {moveBtns("projects", index, current.projects.length, "project " + (index + 1))}
                                    <button type="button" className="text-xs font-semibold text-red-600 hover:underline" onClick={() => removeItem("projects", index)}>Remove</button>
                                  </div>
                                </div>
                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                  <Field label="Project name" value={item.name} onChange={(value) => updateListItem("projects", index, "name", value)} />
                                  <Field label="Your role" value={item.role} onChange={(value) => updateListItem("projects", index, "role", value)} />
                                  <LinksField item={item} onChange={(nextItem) => updateItem("projects", index, nextItem)} fallback="Live Project" />
                                  <Field label="What you built / achieved" value={item.details} onChange={(value) => updateListItem("projects", index, "details", value)} multiline />
                                </div>
                              </div>
                            ))}
                            <button type="button" className="w-full rounded-xl border border-dashed border-black/20 py-2.5 text-sm font-semibold text-[#a14b30] transition hover:border-[#c45c3a]/60 hover:bg-[#c45c3a]/[0.05]" onClick={() => addItem("projects")}>＋ Add project</button>
                          </div>
                              </FormSection>
                            ),
                            skillsLang: (
                              <FormSection {...shell} title="Skills and languages" hint="Tools, strengths and spoken languages">
                          <div className="grid gap-3.5">
                            <CommaListField label="Skills (separate with commas)" value={current.skills} onChange={(items) => updateCurrent((resume) => ({ ...resume, skills: items }))} multiline placeholder="React, JavaScript, communication..." />
                            <CommaListField label="Languages (separate with commas)" value={current.languages} onChange={(items) => updateCurrent((resume) => ({ ...resume, languages: items }))} placeholder="English, Urdu, Punjabi..." />
                          </div>
                              </FormSection>
                            ),
                            certificates: (
                              <FormSection {...shell} title="Certifications" hint="Credentials and courses">
                          <div className="space-y-3">
                            {current.certificates.map((item, index) => (
                              <div key={"certificate-" + index} {...dropProps("certificates", index)} className={"rounded-xl border border-black/[0.08] bg-[#faf8f3] p-3.5" + dndCls("certificates", index)}>
                                <div className="mb-3 flex items-center justify-between">
                                  <p className="flex items-center gap-1.5 text-xs font-bold">{dragGrip("certificates", index, "certificate " + (index + 1))}Certificate {index + 1}</p>
                                  <div className="flex items-center gap-2">
                                    {moveBtns("certificates", index, current.certificates.length, "certificate " + (index + 1))}
                                    <button type="button" className="text-xs font-semibold text-red-600 hover:underline" onClick={() => removeItem("certificates", index)}>Remove</button>
                                  </div>
                                </div>
                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                  <Field label="Certificate" value={item.name} onChange={(value) => updateListItem("certificates", index, "name", value)} />
                                  <Field label="Issuer" value={item.issuer} onChange={(value) => updateListItem("certificates", index, "issuer", value)} />
                                  <Field label="Date" value={item.date} onChange={(value) => updateListItem("certificates", index, "date", value)} />
                                  <LinksField item={item} onChange={(nextItem) => updateItem("certificates", index, nextItem)} fallback="Certification Link" />
                                </div>
                              </div>
                            ))}
                            <button type="button" className="w-full rounded-xl border border-dashed border-black/20 py-2.5 text-sm font-semibold text-[#a14b30] transition hover:border-[#c45c3a]/60 hover:bg-[#c45c3a]/[0.05]" onClick={() => addItem("certificates")}>＋ Add certification</button>
                          </div>
                              </FormSection>
                            ),
                            interests: (
                              <FormSection {...shell} title="Hobbies and interests" hint="Optional personal interests">
                          <div className="space-y-3">
                            {(current.interests || []).map((item, index) => (
                              <div key={"interest-" + index} {...dropProps("interests", index)} className={"rounded-xl border border-black/[0.08] bg-[#faf8f3] p-3.5" + dndCls("interests", index)}>
                                <div className="mb-3 flex items-center justify-between">
                                  <p className="flex items-center gap-1.5 text-xs font-bold">{dragGrip("interests", index, "interest " + (index + 1))}Interest {index + 1}</p>
                                  <div className="flex items-center gap-2">
                                    {moveBtns("interests", index, (current.interests || []).length, "interest " + (index + 1))}
                                    <button type="button" className="text-xs font-semibold text-red-600 hover:underline" onClick={() => removeSimpleItem("interests", index)}>Remove</button>
                                  </div>
                                </div>
                                <Field label="Hobby / interest" value={item} onChange={(value) => updateSimpleItem("interests", index, value)} placeholder="e.g. Open-source development" />
                              </div>
                            ))}
                            <button type="button" className="w-full rounded-xl border border-dashed border-black/20 py-2.5 text-sm font-semibold text-[#a14b30] transition hover:border-[#c45c3a]/60 hover:bg-[#c45c3a]/[0.05]" onClick={() => addSimpleItem("interests")}>＋ Add interest</button>
                            <p className="text-xs leading-relaxed text-muted">Each interest is saved as a separate line in the preview and PDF.</p>
                          </div>
                              </FormSection>
                            ),
                            achievements: (
                              <FormSection {...shell} title="Achievements" hint="Measurable results and recognition">
                          <div className="space-y-3">
                            {(current.achievements || []).map((item, index) => (
                              <div key={"achievement-" + index} {...dropProps("achievements", index)} className={"rounded-xl border border-black/[0.08] bg-[#faf8f3] p-3.5" + dndCls("achievements", index)}>
                                <div className="mb-3 flex items-center justify-between">
                                  <p className="flex items-center gap-1.5 text-xs font-bold">{dragGrip("achievements", index, "achievement " + (index + 1))}Achievement {index + 1}</p>
                                  <div className="flex items-center gap-2">
                                    {moveBtns("achievements", index, (current.achievements || []).length, "achievement " + (index + 1))}
                                    <button type="button" className="text-xs font-semibold text-red-600 hover:underline" onClick={() => removeSimpleItem("achievements", index)}>Remove</button>
                                  </div>
                                </div>
                                <Field label="Achievement details" value={item} onChange={(value) => updateSimpleItem("achievements", index, value)} multiline placeholder="Describe a measurable result or recognition..." />
                              </div>
                            ))}
                            <button type="button" className="w-full rounded-xl border border-dashed border-black/20 py-2.5 text-sm font-semibold text-[#a14b30] transition hover:border-[#c45c3a]/60 hover:bg-[#c45c3a]/[0.05]" onClick={() => addSimpleItem("achievements")}>＋ Add achievement</button>
                            <p className="text-xs leading-relaxed text-muted">Add each achievement separately. Long entries wrap naturally in the document.</p>
                          </div>
                              </FormSection>
                            ),
                          };
                          return <Fragment key={blockId}>{sections[blockId] || null}</Fragment>;
                        })}

                        <FormSection num="09" title="Keywords" hint="Match a job description against your resume" open>
                          <div>
                            <div className="mb-2 flex items-center justify-between">
                              <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#6d655d]">Keywords in your resume · {resumeKeywordsLive.flat.length}</span>
                              {resumeKeywordsLive.flat.length ? <button type="button" className="text-[11px] font-bold text-[#a14b30] hover:underline" onClick={copyKeywords}>Copy ↗</button> : null}
                            </div>
                            {resumeKeywordsLive.grouped.map(({ sub, label, items }) => (
                              <div key={sub} className="mb-2.5 last:mb-0">
                                <div className="mb-1 text-[9px] font-bold uppercase tracking-[0.12em] text-[#6d655d]/80">{label} · {items.length}</div>
                                <div className="flex flex-wrap gap-1.5">
                                  {items.map(({ term, saved, matched, ev, area }) => saved ? (
                                    <button key={"s-" + term} type="button" title="Saved keyword — click to remove" className={"rounded-full border px-2 py-0.5 text-[10px] font-semibold " + (matched ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-black/10 bg-[#f3efe8] text-ink/80")} onClick={() => updateCurrent((resume) => ({ ...resume, keywords: resume.keywords.filter((item) => item !== term) }))}>{term}{matched ? " ✓" : ""} ×</button>
                                  ) : (
                                    <span key={"r-" + term} title={(ev ? `Found: “${ev}”` : "Detected in your resume") + (area && area !== "top" ? ` · ${area}` : "") + (matched ? " · covers this JD term" : "")} className={"rounded-full border px-2 py-0.5 text-[10px] font-semibold " + (matched ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-black/[0.08] bg-white text-ink/70")}>{term}{matched ? " ✓" : ""}</span>
                                  ))}
                                </div>
                              </div>
                            ))}
                            {!resumeKeywordsLive.flat.length ? <p className="text-xs text-muted">Add skills and experience above — the terms detected in your resume will appear here and update live.</p> : null}
                          </div>
                          <div className="mt-4 border-t border-black/[0.06] pt-3.5">
                            <label htmlFor="rb-job-description" className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#6d655d]">Job description</label>
                            <textarea
                              id="rb-job-description"
                              className={inputCls + " mt-2 min-h-[120px] resize-y text-xs leading-relaxed"}
                              value={jobDescription}
                              onChange={(event) => { setJobDescription(event.target.value); setReplaceReview(false); setOptimizeReview(false); setOptimizeResult(null); }}
                              placeholder="Paste the job description here — include responsibilities, required skills and qualifications..."
                            />
                            <div className="mt-1.5 flex items-center justify-between text-[11px] text-muted">
                              <span>{jobDescription.trim().split(/\s+/).filter(Boolean).length} words{kwResult?.note === "ai_unavailable" || kwResult?.note === "gemini_unavailable" ? " · AI unavailable, using local analysis" : kwResult?.note === "ai_not_configured" || kwResult?.note === "gemini_key_not_configured" ? " · AI not configured, using local analysis" : ""}</span>
                              <button type="button" className="font-bold text-[#a14b30] hover:underline" onClick={() => setJobDescription("")}>Clear</button>
                            </div>
                            <div className="mt-2.5 flex items-center justify-between gap-2">
                              <span className={"inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.1em] " + (kwSource === "gemini" || kwSource === "workers_ai" ? "bg-[#16110e] text-white" : "bg-black/[0.06] text-[#6d655d]")}>
                                {kwBusy ? <span className="h-2.5 w-2.5 animate-spin rounded-full border border-current border-t-transparent" /> : null}
                                {kwSource === "gemini" ? "Gemini AI" + (kwResult?.model ? " · " + kwResult.model.replace(/^gemini-/, "") : "") : kwSource === "workers_ai" ? "Cloudflare AI" + (kwResult?.model ? " · " + kwResult.model.replace(/^@cf\/meta\//, "").replace(/-instruct.*$/, "") : "") : "Local analysis"}
                              </span>
                              <button type="button" className={btnSmall} onClick={runKeywordAnalysis} disabled={kwBusy}>{kwBusy ? "Analysing…" : "Analyse ↻"}</button>
                            </div>
                          </div>
                          {kwResult || kwBusy || localEntries.length ? (
                            <div className="mt-4 border-t border-black/[0.06] pt-3.5">
                              <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#6d655d]">{jdStats.total} terms identified · {matchedKeywords.length} matched · {missingKeywords.length} to review</span>
                              {matchedKeywords.length ? (
                                <div className="mt-2.5 flex flex-wrap gap-1.5">
                                  {matchedKeywords.map((word) => (
                                    <span key={"m-" + word} title={(kwDetails.get(word)?.category || "") + (kwDetails.get(word)?.priority ? " · " + kwDetails.get(word).priority : "")} className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">{displayTerm(word)} ✓</span>
                                  ))}
                                </div>
                              ) : null}
                              {[["critical", "Must have"], ["high", "Recommended"], ["medium", "Consider"], ["nice", "Nice to have"]].map(([prio, label]) => {
                                const group = missingByPriority.filter((w) => (kwDetails.get(w)?.priority || "medium") === prio);
                                if (!group.length) return null;
                                return (
                                  <div key={prio} className="mt-2.5">
                                    <p className={"mb-1 text-[9px] font-bold uppercase tracking-[0.12em] " + (prio === "critical" ? "text-[#a14b30]" : "text-[#6d655d]")}>{label}</p>
                                    <div className="flex flex-wrap gap-1.5">
                                      {group.map((word) => {
                                        const d = kwDetails.get(word);
                                        return <button key={"x-" + word} type="button" title={(kwSuggestions.find((s) => canonicalTerm(s.term) === word)?.reason || "Add to saved keywords") + (d?.category ? " · " + d.category : "")} className={"rounded-full border px-2 py-0.5 text-[10px] font-semibold transition hover:bg-[#c45c3a] hover:text-white " + (prio === "critical" ? "border-[#c45c3a] bg-[#c45c3a]/10 text-[#a14b30]" : "border-[#e8cbbd] bg-[#faf0ea] text-[#a14b30]")} onClick={() => addKeyword(displayTerm(word))}>＋ {displayTerm(word)}</button>;
                                      })}
                                    </div>
                                  </div>
                                );
                              })}
                              {missingByPriority.filter((w) => !kwDetails.get(w)?.priority).length ? (
                                <div className="mt-2.5 flex flex-wrap gap-1.5">
                                  {missingByPriority.filter((w) => !kwDetails.get(w)?.priority).map((word) => (
                                    <button key={"x-" + word} type="button" title={(kwSuggestions.find((s) => canonicalTerm(s.term) === word)?.reason) || "Add to saved keywords"} className="rounded-full border border-[#e8cbbd] bg-[#faf0ea] px-2 py-0.5 text-[10px] font-semibold text-[#a14b30] transition hover:bg-[#c45c3a] hover:text-white" onClick={() => addKeyword(displayTerm(word))}>＋ {displayTerm(word)}</button>
                                  ))}
                                </div>
                              ) : null}
                              {!matchedKeywords.length && !missingKeywords.length && !kwBusy ? <p className="mt-2 text-xs text-muted">No terms identified yet.</p> : null}
                              {kwBusy && !kwResult ? <p className="mt-2 text-xs text-muted">Analysing job description…</p> : null}
                              {optimizeResult ? (
                                <div className="mt-3 rounded-xl border border-emerald-300/60 bg-[#f2faf5] p-3">
                                  <div className="flex items-start justify-between gap-2">
                                    <p className="text-xs font-bold text-emerald-800">✓ Resume Optimization Complete</p>
                                    <button type="button" className="-mt-0.5 text-xs font-bold text-[#6d655d] hover:text-ink" onClick={() => setOptimizeResult(null)} title="Dismiss">×</button>
                                  </div>
                                  <p className="mt-1 text-[11px] leading-relaxed text-muted">
                                    {optimizeResult.changesApplied} change{optimizeResult.changesApplied === 1 ? "" : "s"} applied · <span className="font-semibold text-emerald-700">{optimizeResult.added.length} keywords added</span> · {optimizeResult.alreadyPresent.length} already present{optimizeResult.stillMissing.length ? <> · <span className="font-semibold text-[#a14b30]">{optimizeResult.stillMissing.length} still missing</span></> : ""} · <span className="font-semibold text-ink">{jdStats.matched.length}/{jdStats.total} JD terms matched</span>
                                  </p>
                                  {optimizeResult.added.length ? (
                                    <div className="mt-2.5">
                                      <p className="mb-1 text-[9px] font-bold uppercase tracking-[0.12em] text-emerald-800">Successfully added</p>
                                      <div className="flex flex-wrap gap-1.5">
                                        {optimizeResult.added.map((a) => (
                                          <span key={"oa-" + a.display} title={"Listed in " + a.sections.join(" + ")} className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">＋ {a.display} <span className="font-normal text-emerald-700/80">· {a.sections.join(" + ")}</span></span>
                                        ))}
                                      </div>
                                    </div>
                                  ) : null}
                                  {optimizeResult.alreadyPresent.length ? (
                                    <div className="mt-2">
                                      <p className="mb-1 text-[9px] font-bold uppercase tracking-[0.12em] text-[#6d655d]">Already present</p>
                                      <div className="flex flex-wrap gap-1.5">
                                        {optimizeResult.alreadyPresent.map((p) => (
                                          <span key={"op-" + p.display} className="rounded-full border border-black/10 bg-white px-2 py-0.5 text-[10px] font-semibold text-ink/70">{p.display}</span>
                                        ))}
                                      </div>
                                    </div>
                                  ) : null}
                                  {optimizeResult.stillMissing.length ? (
                                    <div className="mt-2">
                                      <p className="mb-1 text-[9px] font-bold uppercase tracking-[0.12em] text-[#a14b30]">Still missing — no resume evidence</p>
                                      <div className="flex flex-wrap gap-1.5">
                                        {optimizeResult.stillMissing.map((t) => <span key={"om-" + t} className="rounded-full border border-black/15 bg-white px-2 py-0.5 text-[10px] font-semibold text-muted">{t}</span>)}
                                      </div>
                                      <p className="mt-1.5 text-[10px] leading-relaxed text-muted">Not claimed — gain the experience first, then add it.</p>
                                    </div>
                                  ) : null}
                                </div>
                              ) : null}
                              {optimizePlan?.changes.length ? (
                                <div className="mt-3 rounded-xl border border-[#c45c3a]/30 bg-[#fdf6f2] p-3">
                                  <p className="text-xs font-bold text-ink">Improve the writing across summary, experience, projects and skills.</p>
                                  <p className="mt-1 text-[11px] leading-relaxed text-muted">
                                    {optimizePlan.changes.length} improvement{optimizePlan.changes.length === 1 ? "" : "s"} proposed{optimizePlan.stats.surfaced ? ` · ${optimizePlan.stats.surfaced} evidenced JD term${optimizePlan.stats.surfaced === 1 ? "" : "s"} to list in Skills` : ""}{optimizePlan.stats.unsupported ? ` · ${optimizePlan.stats.unsupported} JD term${optimizePlan.stats.unsupported === 1 ? "" : "s"} unsupported — left as skill gap${optimizePlan.stats.unsupported === 1 ? "" : "s"}` : ""}
                                  </p>
                                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                                    <button type="button" className={btnAccent + " !px-3.5 !py-2 text-xs"} onClick={openOptimize} disabled={!optimizePlan.changes.length} title="Review evidence-backed rewrites for every section, then apply">
                                      Optimize Entire Resume for This JD ⚡
                                    </button>
                                    {optimizeBackup?.id === current.id ? (
                                      <button type="button" className={btnGhost + " !px-3.5 !py-1.5 text-xs"} onClick={undoOptimize} title="Restore the resume as it was before the last optimization">Undo optimization ↩</button>
                                    ) : null}
                                  </div>
                                </div>
                              ) : optimizePlan ? (
                                <div className="mt-3 rounded-xl border border-emerald-200 bg-[#f2faf5] p-3">
                                  <p className="text-xs font-bold text-emerald-800">✓ Optimization applied — no further improvements to propose.</p>
                                  <p className="mt-1 text-[11px] leading-relaxed text-muted">
                                    {jdStats.matched.length} of {jdStats.total} JD terms matched{jdStats.missing.length ? ` · ${jdStats.missing.length} still missing — no resume evidence, stays unclaimed` : " — full coverage"}
                                  </p>
                                  {optimizeBackup?.id === current.id ? (
                                    <button type="button" className={btnGhost + " mt-2 !px-3.5 !py-1.5 text-xs"} onClick={undoOptimize} title="Restore the resume as it was before the last optimization">Undo optimization ↩</button>
                                  ) : null}
                                </div>
                              ) : null}
                              {missingKeywords.length ? (
                                <div className="mt-3 flex flex-wrap gap-2">
                                  <button type="button" className={btnSmall} onClick={addMissingToSkills} title="Copy these terms into the resume Skills section">Add all to Skills →</button>
                                  <button type="button" className={btnSmall} onClick={alignKeywordsToJob} title="Replace saved keywords with the full JD-aligned set">Align saved keywords to JD</button>
                                </div>
                              ) : null}
                              {jdKeywordSet.length ? (
                                <div className="mt-3">
                                  {!replaceReview ? (
                                    <button type="button" className={btnAccent + " !px-3.5 !py-2 text-xs"} onClick={() => setReplaceReview(true)} title="Replace the Skills list shown on your resume with the extracted JD keywords">
                                      Replace current keywords with JD keywords ↻
                                    </button>
                                  ) : replacePlan ? (
                                    <div className="rounded-xl border border-[#c45c3a]/30 bg-[#fdf6f2] p-3">
                                      <p className="text-xs font-bold text-ink">Replace your Skills section with {replacePlan.incoming.length} JD keywords?</p>
                                      <p className="mt-1 text-[11px] leading-relaxed text-muted">
                                        {replacePlan.kept.length} already present · <span className="font-semibold text-emerald-700">{replacePlan.added.length} will be added</span> · <span className="font-semibold text-[#a14b30]">{replacePlan.removed.length} will be removed</span>
                                      </p>
                                      {replacePlan.added.length ? (
                                        <div className="mt-2 flex flex-wrap gap-1">
                                          {replacePlan.added.slice(0, 14).map((t) => <span key={"a-" + t} className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">＋ {t}</span>)}
                                          {replacePlan.added.length > 14 ? <span className="px-1 text-[10px] text-muted">+{replacePlan.added.length - 14} more</span> : null}
                                        </div>
                                      ) : null}
                                      {replacePlan.removed.length ? (
                                        <div className="mt-2 flex flex-wrap gap-1">
                                          {replacePlan.removed.slice(0, 10).map((t) => <span key={"r-" + t} className="rounded-full border border-black/10 bg-white px-2 py-0.5 text-[10px] font-medium text-muted line-through decoration-[#c45c3a]/60">{t}</span>)}
                                          {replacePlan.removed.length > 10 ? <span className="px-1 text-[10px] text-muted">+{replacePlan.removed.length - 10} more</span> : null}
                                        </div>
                                      ) : null}
                                      <p className="mt-2 text-[10px] leading-relaxed text-muted">This updates the Skills list on your resume — the live preview and exported PDF change immediately. You can still edit skills afterwards.</p>
                                      <div className="mt-2.5 flex gap-2">
                                        <button type="button" className={btnAccent + " !px-3.5 !py-1.5 text-xs"} onClick={confirmReplaceKeywords}>Replace now</button>
                                        <button type="button" className={btnGhost + " !px-3.5 !py-1.5 text-xs"} onClick={() => setReplaceReview(false)}>Cancel</button>
                                      </div>
                                    </div>
                                  ) : null}
                                </div>
                              ) : null}
                              {kwSuggestions.some((s) => s.reason && missingKeywords.includes(canonicalTerm(s.term))) ? (
                                <ul className="mt-3 space-y-1 border-t border-black/[0.06] pt-2.5">
                                  {kwSuggestions.filter((s) => s.reason && missingKeywords.includes(canonicalTerm(s.term))).slice(0, 6).map((s) => (
                                    <li key={s.term} className="text-[11px] leading-relaxed text-muted"><span className="font-semibold text-ink">{s.term}</span> — {s.reason}</li>
                                  ))}
                                </ul>
                              ) : null}
                              <p className="mt-3 text-[11px] leading-relaxed text-muted">Only add a term when it accurately describes your skills or experience.</p>
                            </div>
                          ) : null}
                          <p className="mt-3 flex items-center gap-1.5 border-t border-black/[0.06] pt-3 text-[11px] leading-relaxed text-[#6d655d]"><Icon name="shield" className="h-3.5 w-3.5 shrink-0 text-emerald-700" /> AI mode sends the job description and resume text to Google Gemini via our server — your key is never exposed. Local analysis stays on this device.</p>
                          {optimizeReview && optimizePlan ? (
                            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 max-sm:items-end max-sm:p-0" onClick={() => setOptimizeReview(false)}>
                              <div className="rb-sheet-pop flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl max-sm:max-h-[88dvh] max-sm:rounded-b-none max-sm:rounded-t-3xl" onClick={(event) => event.stopPropagation()}>
                                <div className="border-b border-black/[0.06] px-5 py-4">
                                  <h3 className="text-base font-bold tracking-tight">Resume optimization — review before applying</h3>
                                  <p className="mt-1 text-[11px] leading-relaxed text-muted">
                                    {optimizePlan.stats.matched} JD terms already in your resume{optimizePlan.incorporated.length ? <> · <span className="font-semibold text-emerald-700">{optimizePlan.incorporated.length} evidenced term{optimizePlan.incorporated.length === 1 ? "" : "s"} to list in Skills</span></> : ""}{optimizePlan.unsupported.length ? <> · <span className="font-semibold text-[#a14b30]">{optimizePlan.unsupported.length} have no resume evidence{(() => { const n = Object.values(optimizePlacements || {}).filter(Boolean).length; return n ? ` — ${n} assigned for placement` : " and will not be claimed"; })()}</span></> : ""}
                                  </p>
                                </div>
                                <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
                                  {optimizePlan.changes.map((ch) => {
                                    const original = ch.original ?? ch.before ?? "";
                                    const suggested = ch.suggested ?? ch.after ?? "";
                                    // A suggestion must change something — never show unchanged
                                    // content as if it were an improvement.
                                    if (!suggested || suggested === original) return null;
                                    const checked = !optimizeSelected || optimizeSelected.has(ch.id);
                                    const diff = wordDiff(original, suggested);
                                    return (
                                      <label key={ch.id} className={"block cursor-pointer rounded-xl border p-3.5 transition " + (checked ? "border-[#c45c3a]/40 bg-[#fdf9f6]" : "border-black/10 bg-white opacity-60")}>
                                        <span className="flex items-start gap-2.5">
                                          <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[#c45c3a]" checked={checked} onChange={() => toggleOptimizeChange(ch.id)} />
                                          <span className="min-w-0 flex-1">
                                            <span className="flex items-center gap-2">
                                              <span className="text-xs font-bold text-ink">{ch.label}</span>
                                              <span className="rounded-full bg-[#f3efe8] px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.1em] text-[#6d655d]">{ch.section}</span>
                                            </span>
                                            <span className="mt-2 grid gap-2 sm:grid-cols-2">
                                              {original ? (
                                                <span className="block rounded-lg bg-[#f7f3ec] p-2.5">
                                                  <span className="text-[9px] font-bold uppercase tracking-[0.1em] text-muted">Original</span>
                                                  <span className="mt-0.5 block whitespace-pre-line text-[11px] leading-relaxed text-muted"><DiffSegments segments={diff.before} markClass="rb-diff-del" /></span>
                                                </span>
                                              ) : null}
                                              <span className={"block rounded-lg bg-emerald-50/70 p-2.5" + (original ? "" : " sm:col-span-2")}>
                                                <span className="text-[9px] font-bold uppercase tracking-[0.1em] text-emerald-700">Suggested</span>
                                                <span className="mt-0.5 block whitespace-pre-line text-[11px] font-medium leading-relaxed text-ink"><DiffSegments segments={diff.after} markClass="rb-diff-add" /></span>
                                              </span>
                                            </span>
                                            {ch.why?.length ? (
                                              <span className="mt-1.5 block">
                                                <span className="text-[9px] font-bold uppercase tracking-[0.1em] text-muted">Why this helps</span>
                                                <span className="mt-0.5 block text-[10px] leading-relaxed text-muted">{ch.why.map((w, i) => <span key={i} className="mr-1.5 inline-block rounded bg-[#f3efe8] px-1.5 py-0.5">{w}</span>)}</span>
                                              </span>
                                            ) : null}
                                            {ch.jdRelevance?.length ? (
                                              <span className="mt-1.5 block">
                                                <span className="text-[9px] font-bold uppercase tracking-[0.1em] text-muted">JD relevance</span>
                                                <span className="mt-0.5 block text-[10px] leading-relaxed text-muted">{ch.jdRelevance.join(" · ")}</span>
                                              </span>
                                            ) : null}
                                            {ch.evidence ? (
                                              <span className="mt-1.5 block rounded-lg border-l-2 border-emerald-500/60 bg-emerald-50/40 py-1 pl-2.5">
                                                <span className="text-[9px] font-bold uppercase tracking-[0.1em] text-emerald-700">Evidence — from your resume</span>
                                                <span className="mt-0.5 block whitespace-pre-line text-[10px] italic leading-relaxed text-ink/70">{ch.evidence}</span>
                                              </span>
                                            ) : null}
                                          </span>
                                        </span>
                                      </label>
                                    );
                                  })}
                                  {optimizePlan.unsupported.length ? (
                                    <div className="rounded-xl border border-black/10 bg-[#faf8f5] p-3.5">
                                      <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#a14b30]">Skill gaps — not claimed</p>
                                      <p className="mt-1 text-[11px] leading-relaxed text-muted">The JD asks for these, but your resume shows no evidence. Nothing is claimed automatically — if you <span className="font-semibold">do</span> have the experience, choose where each term belongs.</p>
                                      <div className="mt-2 flex flex-wrap gap-1.5">
                                        {optimizePlan.unsupported.map((u) => {
                                          const dest = optimizePlacements?.[u.term] || "";
                                          return (
                                            <span key={"u-" + u.term} title={keywordPriorityReason(u.priority)} className={"inline-flex items-center overflow-hidden rounded-full border bg-white text-[10px] font-semibold " + (dest ? "border-emerald-500/50 text-emerald-800" : "border-black/15 text-muted")}>
                                              <span className="py-0.5 pl-2">{u.display}</span>
                                              <select
                                                aria-label={`Add ${u.display} to`}
                                                className={"cursor-pointer border-0 bg-transparent py-0.5 pl-1 pr-1.5 text-[10px] font-semibold outline-none " + (dest ? "text-emerald-700" : "text-muted")}
                                                value={dest}
                                                onChange={(e) => setOptimizePlacements((m) => {
                                                  const next = { ...(m || {}) };
                                                  if (e.target.value) next[u.term] = e.target.value; else delete next[u.term];
                                                  return next;
                                                })}
                                              >
                                                <option value="">Not adding</option>
                                                <option value="skills">→ Skills list</option>
                                                {(current.projects || []).map((p, i) => (
                                                  <option key={"gpo-" + i} value={"proj-" + i}>→ {p.name || "Project " + (i + 1)}</option>
                                                ))}
                                              </select>
                                            </span>
                                          );
                                        })}
                                      </div>
                                      {Object.values(optimizePlacements || {}).some(Boolean) ? (
                                        <div className="mt-2 space-y-1 border-t border-black/[0.06] pt-2">
                                          {(() => {
                                            const byDest = new Map();
                                            for (const u of optimizePlan.unsupported) {
                                              const dest = optimizePlacements?.[u.term];
                                              if (!dest) continue;
                                              if (!byDest.has(dest)) byDest.set(dest, []);
                                              byDest.get(dest).push(u);
                                            }
                                            return [...byDest.entries()].map(([dest, entries]) => (
                                              <p key={"gp-" + dest} className="text-[10px] leading-relaxed text-muted">
                                                <span className="font-semibold text-ink">{dest === "skills" ? "Skills list" : `Projects — ${current.projects?.[parseInt(dest.slice(5), 10)]?.name || "Project"}`}:</span>{" "}
                                                {dest === "skills" ? `adds ${entries.map((e) => e.display).join(", ")}` : <>appends <span className="italic">“{gapClauseFor(entries)}”</span></>}
                                              </p>
                                            ));
                                          })()}
                                        </div>
                                      ) : null}
                                    </div>
                                  ) : null}
                                  <p className="text-[10px] leading-relaxed text-muted">Changes improve the writing of your actual experience — no keywords are injected into sentences automatically, and skill gaps are only claimed where you explicitly place them. Nothing is written until you confirm, and the original stays recoverable via Undo optimization.</p>
                                </div>
                                <div className="flex flex-wrap items-center gap-2 border-t border-black/[0.06] px-5 py-3.5">
                                  <button type="button" className={btnAccent + " !px-4 !py-2 text-xs"} onClick={() => confirmOptimize(true)}>Apply all changes</button>
                                  <button type="button" className={btnGhost + " !px-4 !py-2 text-xs"} onClick={() => confirmOptimize(false)} disabled={(!optimizeSelected || !optimizeSelected.size) && !Object.values(optimizePlacements || {}).some(Boolean)}>Apply selected ({(optimizeSelected?.size || 0) + Object.values(optimizePlacements || {}).filter(Boolean).length})</button>
                                  <button type="button" className={btnGhost + " !px-4 !py-2 text-xs"} onClick={() => setOptimizeReview(false)}>Cancel</button>
                                </div>
                              </div>
                            </div>
                          ) : null}
                        </FormSection>

                        <div className="flex flex-wrap gap-2.5 pb-2 pt-1">
                          <button type="button" className={btnGhost} onClick={exportBackup}>Export editable backup</button>
                          <button type="button" className={btnAccent} onClick={printResume}>Download PDF →</button>
                        </div>
                      </div>

                      <div className="rb-live-preview flex flex-col overflow-hidden rounded-2xl border border-black/10 bg-[#e7e3da]">
                        <div className="rb-preview-head flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.07] bg-[#fdfbf7] px-4 py-2.5">
                          <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[#6d655d]">
                            <span className="h-2 w-2 rounded-full bg-[#c45c3a]" aria-hidden /> Live preview
                          </p>
                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => setShowPreviewTemplates((open) => !open)}
                              aria-expanded={showPreviewTemplates}
                              aria-label="Change resume template in live preview"
                              className={
                                "flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition " +
                                (showPreviewTemplates ? "border-[#c45c3a] bg-[#c45c3a]/10 text-[#a14b30]" : "border-black/10 bg-white text-ink/70 hover:border-[#c45c3a]/40")
                              }
                            >
                              <Icon name="spark" className="h-3.5 w-3.5" /> Templates · <span className="text-[#a14b30]">{TEMPLATE_OPTIONS.find((item) => item.id === current.template)?.name || "Selected"}</span>
                              <Icon name={showPreviewTemplates ? "chevron-left" : "chevron-right"} className={"h-3 w-3 " + (showPreviewTemplates ? "-rotate-90" : "rotate-90")} />
                            </button>
                            <div className="hidden items-center gap-1.5 sm:flex" role="group" aria-label="Accent color">
                              <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#6d655d]">Accent</span>
                              {["#b85c3d", "#1f4f4a", "#3857a6", "#7553a3", "#263342"].map((color) => (
                                <button
                                  key={color}
                                  type="button"
                                  style={{ background: color }}
                                  className={"h-5 w-5 rounded-full transition pressable " + (current.accent === color ? "ring-2 ring-[#c45c3a] ring-offset-1 ring-offset-white" : "ring-1 ring-black/15")}
                                  aria-label={"Use " + color}
                                  onClick={() => updateCurrent((resume) => ({ ...resume, accent: color }))}
                                />
                              ))}
                            </div>
                          </div>
                        </div>
                        <div className={"rb-preview-canvas min-h-[420px] flex-1 overflow-auto p-4 sm:p-5" + (showPreviewTemplates ? " has-template-dock" : "")}>
                          <ResumePreview resume={current} />
                        </div>
                        {showPreviewTemplates ? (
                          <PreviewTemplateDock resume={current} stripRef={previewTemplateStripRef} onClose={() => setShowPreviewTemplates(false)} onApply={applyTemplate} />
                        ) : null}
                        <div className="rb-preview-foot flex items-center justify-between gap-3 border-t border-black/[0.07] bg-[#fdfbf7] px-4 py-2.5">
                          <p className="text-[11px] text-[#6d655d]">Text stays selectable in the exported document.</p>
                        </div>
                      </div>
                    </div>

                    {isNarrowViewport ? (
                      <button
                        type="button"
                        className="rb-mobile-peek"
                        onClick={() => setMobilePreviewOpen(true)}
                        aria-label="Open full-screen resume preview"
                      >
                        <span className="rb-mobile-peek-thumb" aria-hidden="true">
                          <ResumePreview resume={current} compact />
                        </span>
                        <span className="rb-mobile-peek-copy">
                          <span className="rb-mobile-peek-title">Live preview</span>
                          <span className="rb-mobile-peek-sub">{TEMPLATE_OPTIONS.find((item) => item.id === current.template)?.name || "Selected"} · updates as you type</span>
                        </span>
                        <span className="rb-mobile-peek-cta"><Icon name="arrow-ne" className="h-4 w-4" /></span>
                      </button>
                    ) : null}

                    {isNarrowViewport && mobilePreviewOpen ? (
                      <div className="rb-mobile-sheet" role="dialog" aria-modal="true" aria-label="Resume preview">
                        <div className="rb-mobile-sheet-head">
                          <button type="button" className="rb-mobile-sheet-close" onClick={() => setMobilePreviewOpen(false)} aria-label="Close preview"><Icon name="close" className="h-4 w-4" /></button>
                          <p className="rb-mobile-sheet-title"><span className="h-2 w-2 rounded-full bg-[#c45c3a]" aria-hidden /> Live preview</p>
                          <button
                            type="button"
                            onClick={() => setShowPreviewTemplates((open) => !open)}
                            aria-expanded={showPreviewTemplates}
                            className={
                              "flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition " +
                              (showPreviewTemplates ? "border-[#c45c3a] bg-[#c45c3a]/10 text-[#a14b30]" : "border-black/10 bg-white text-ink/70")
                            }
                          >
                            <Icon name="spark" className="h-3.5 w-3.5" /> {TEMPLATE_OPTIONS.find((item) => item.id === current.template)?.name || "Designs"}
                          </button>
                          <button type="button" className={btnPrimary + " !px-3.5 !py-1.5 text-xs"} onClick={printResume}><Icon name="upload" className="h-3.5 w-3.5" /> Export</button>
                        </div>
                        <div className="rb-mobile-sheet-canvas">
                          <ScaledSheet resume={current} />
                        </div>
                        {showPreviewTemplates ? (
                          <PreviewTemplateDock resume={current} stripRef={previewTemplateStripRef} onClose={() => setShowPreviewTemplates(false)} onApply={applyTemplate} bottomClass="bottom-3" />
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </section>
          </div>
        </div>
      </section>

      {/* ─────────────── Template showcase marquee ─────────────── */}
      <section className="rs-mkt border-t border-black/[0.07] bg-[#faf7f1] py-16" id="templates">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <Badge className="bg-[#c45c3a]/10 text-[#a14b30]">Template library</Badge>
              <h2 className="display mt-3 text-3xl tracking-tight sm:text-4xl">16 layouts. One clear story.</h2>
              <p className="mt-2 max-w-xl text-sm text-[#6d655d]">From first roles to senior positions — pick the structure that makes your strongest work easy to read.</p>
            </div>
            <button type="button" className={btnGhost} onClick={() => goToApp("templates")}>Browse all templates ↗</button>
          </div>
        </div>
        <div className="rs-marquee mt-9">
          <div className="rs-marquee-track">
            {[...TEMPLATE_OPTIONS, ...TEMPLATE_OPTIONS].map((template, index) => (
              <button
                key={template.id + "-" + index}
                type="button"
                onClick={() => goToApp("templates")}
                className="rs-showcase-thumb w-[168px] shrink-0 overflow-hidden rounded-xl border border-black/10 bg-white text-left shadow-sm transition hover:-translate-y-1 hover:shadow-[0_16px_36px_rgba(22,17,14,0.12)]"
                aria-label={"Preview the " + template.name + " template"}
                tabIndex={index >= TEMPLATE_OPTIONS.length ? -1 : 0}
              >
                <div className="flex h-[208px] items-start justify-center overflow-hidden bg-[#ece8df] pt-2.5">
                  <ResumePreview resume={{ ...TEMPLATE_PREVIEW, template: template.id, accent: template.color }} compact />
                </div>
                <div className="px-3 py-2.5">
                  <p className="truncate text-xs font-bold tracking-tight">{template.name}</p>
                  <p className="truncate text-[10px] font-medium text-[#a14b30]">{template.tag}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* ─────────────── Features ─────────────── */}
      <section className="rs-mkt mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8" id="features">
        <Badge className="bg-[#c45c3a]/10 text-[#a14b30]">Why it works</Badge>
        <h2 className="display mt-3 max-w-2xl text-3xl tracking-tight sm:text-4xl">Everything a serious resume needs — nothing it doesn&rsquo;t.</h2>
        <div className="mt-9 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature) => (
            <article key={feature.title} className="card-lift rounded-3xl border border-black/10 bg-card p-6">
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-[#16110e] text-white">
                <Icon name={feature.icon} className="h-5 w-5" />
              </span>
              <h3 className="mt-4 text-base font-bold tracking-tight">{feature.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#6d655d]">{feature.text}</p>
            </article>
          ))}
        </div>
        <p className="mt-8 max-w-3xl text-sm leading-relaxed text-[#6d655d]">
          Resume Studio is built and maintained by <Link href="/" className="font-semibold text-[#a14b30] underline-offset-4 hover:underline">NovexaHub</Link>, a software
          development studio. Need a custom tool, a portfolio site or a product built for your own business?{" "}
          <Link href="/contact" className="font-semibold text-[#a14b30] underline-offset-4 hover:underline">Talk to the studio</Link> or explore{" "}
          <Link href="/services" className="font-semibold text-[#a14b30] underline-offset-4 hover:underline">our services</Link>.
        </p>
      </section>

      {/* ─────────────── FAQ ─────────────── */}
      <section className="rs-mkt border-t border-black/[0.07] bg-[#faf7f1] py-16" id="resume-faq">
        <div className="mx-auto grid grid-cols-1 max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-[.8fr_1.2fr] lg:px-8">
          <div>
            <Badge className="bg-[#c45c3a]/10 text-[#a14b30]">Good to know</Badge>
            <h2 className="display mt-3 text-3xl tracking-tight sm:text-4xl">Questions, answered.</h2>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-[#6d655d]">Everything you need to know about building, importing and exporting your resume with Resume Studio.</p>
          </div>
          <div className="space-y-3">
            {FAQ_ITEMS.map((item) => (
              <details key={item.q} className="rs-acc group rounded-2xl border border-black/10 bg-card px-5 py-4">
                <summary className="flex items-center justify-between gap-4 text-sm font-semibold tracking-tight">
                  {item.q}
                  <span className="rs-acc-caret grid h-6 w-6 shrink-0 place-items-center rounded-full border border-black/10 text-xs text-[#a14b30]">⌄</span>
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-[#6d655d]">{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ─────────────── Final CTA ─────────────── */}
      <section className="rs-mkt mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-[2rem] bg-[#16110e] px-6 py-14 text-center text-white sm:px-12">
          <div aria-hidden className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-[#c45c3a]/25 blur-3xl" />
          <div aria-hidden className="pointer-events-none absolute -bottom-28 -right-16 h-72 w-72 rounded-full bg-[#c45c3a]/20 blur-3xl" />
          <div className="relative">
            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#e4a192]">Free · Private · No sign-up</p>
            <h2 className="display mx-auto mt-4 max-w-2xl text-3xl tracking-tight sm:text-4xl">Your next chapter deserves a sharper first page.</h2>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-white/70 sm:text-base">Build a resume you are proud to send — in minutes, not hours. Your data stays in your browser.</p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <button type="button" className={btnAccent + " px-7 py-3 text-base"} onClick={createResume}>Start building free <Icon name="arrow" className="h-4 w-4" /></button>
              <Link href="/services" className="inline-flex items-center justify-center gap-2 rounded-full border border-white/25 px-6 py-3 text-sm font-semibold text-white transition hover:bg-white/10">Explore NovexaHub services</Link>
            </div>
          </div>
        </div>
      </section>

      {/* ─────────────── Import modal ─────────────── */}
      {showImport ? (
        <div className="rb-modal-backdrop fixed inset-0 z-[1000] grid place-items-center bg-[#16110e]/60 p-4 backdrop-blur-sm max-sm:place-items-end max-sm:p-0" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowImport(false); }}>
          <section className="rb-modal rb-sheet-pop relative max-h-[88vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-black/10 bg-[#fdfbf7] p-6 shadow-2xl sm:p-8 max-sm:max-h-[92dvh] max-sm:rounded-b-none" role="dialog" aria-modal="true" aria-labelledby="rb-import-title">
            <button type="button" onClick={() => setShowImport(false)} aria-label="Close" className="absolute right-4 top-4 grid h-8 w-8 place-items-center rounded-full border border-black/10 bg-white text-lg leading-none text-ink/60 hover:border-[#c45c3a]/40">×</button>
            <Badge className="bg-[#c45c3a]/10 text-[#a14b30]">Instant document import</Badge>
            <h3 id="rb-import-title" className="display mt-3 text-2xl tracking-tight">Import a resume</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted">Choose a resume document — it is parsed locally and loads straight into the editor.</p>
            <label className="mt-5 grid cursor-pointer place-items-center gap-1.5 rounded-2xl border-2 border-dashed border-black/15 bg-white px-6 py-9 text-center transition hover:border-[#c45c3a]/50 hover:bg-[#c45c3a]/[0.03]">
              <span className="grid h-11 w-11 place-items-center rounded-full bg-[#f3efe8] text-[#a14b30]"><Icon name="download" className="h-5 w-5" /></span>
              <span className="text-sm font-bold">{busy ? "Reading and validating your file…" : "Choose a resume file"}</span>
              <span className="text-xs font-semibold text-[#a14b30]">PDF · DOCX · TXT · JSON</span>
              <span className="max-w-sm text-[11px] leading-relaxed text-muted">One file per import — the parsed resume opens in the editor immediately.</span>
              <input ref={fileRef} type="file" accept=".pdf,.docx,.txt,.json" onChange={handleImportFiles} disabled={busy} className="sr-only" />
            </label>
            <div className="mt-4 rounded-xl border border-black/[0.07] bg-[#f7f3ea] px-4 py-3 text-[11px] leading-relaxed text-[#6d655d]">
              <strong className="text-ink">Import checks:</strong> text layer or OCR required · unreadable scans rejected · unsupported files rejected
            </div>
            <div className="my-5 flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.18em] text-[#a39a8d]">
              <span className="h-px flex-1 bg-black/10" /> or paste resume text <span className="h-px flex-1 bg-black/10" />
            </div>
            <textarea className={inputCls + " min-h-[120px] resize-y leading-relaxed"} value={importText} onChange={(event) => setImportText(event.target.value)} placeholder="Paste the selectable text from your resume. Keep section headings such as Experience, Education and Skills for better results..." />
            <button type="button" className={btnAccent + " mt-3 w-full"} onClick={importPastedText}>Import pasted resume →</button>
            <p className="mt-4 text-center text-[11px] leading-relaxed text-muted">Files are processed locally in your browser — never uploaded to NovexaHub. The imported resume opens in the editor right away.</p>
          </section>
        </div>
      ) : null}

      {toast ? (
        <div className="rb-toast fixed bottom-6 right-6 z-[1100] max-w-sm rounded-2xl border border-white/10 bg-[#16110e] px-5 py-3.5 text-sm font-medium text-white shadow-2xl" role="status">{toast}</div>
      ) : null}

      {/* ─────── Required feedback — shown once after a successful export ─────── */}
      {feedbackRequired ? (
        <div className="fixed inset-0 z-[1200] overflow-y-auto bg-[#fbf8f2]" role="dialog" aria-modal="true" aria-label="Required feedback">
          <div className="mx-auto max-w-2xl px-4 py-10 sm:py-14">
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#a14b30]">One last step</p>
            <h4 className="display mt-2 text-3xl tracking-tight">How was your resume?</h4>
            <p className="mt-2 text-sm leading-relaxed text-[#6d655d]">A quick required check before you go — a rating and one tap is all it takes.</p>
            <div className="mt-7">
              <FeedbackPanel
                onDone={() => {
                  window.setTimeout(() => {
                    setFeedbackRequired(false);
                    setFeedbackNudge(false);
                    setView("editor");
                  }, 1600);
                }}
              />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
