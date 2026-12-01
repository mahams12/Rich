// Resume Studio editor helpers — pure JS (no DOM/React) so they can be
// unit-tested in Node and shared between the editor form and the preview.

// ── Links ─────────────────────────────────────────────────────────────────

// Normalize a user-entered URL for storage + href use. Adds https:// when the
// scheme is missing; validates that a real host is present. Never invents a
// destination — an unparseable value returns ok:false so the UI can flag it.
export function normalizeResumeUrl(raw) {
  const text = String(raw || "").trim();
  if (!text) return { url: "", ok: false };
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(text)
    ? text
    : "https://" + text.replace(/^\/+/, "");
  try {
    const u = new URL(withScheme);
    const hostOk = u.hostname === "localhost" || /^[^\s]+\.[^\s.]{2,}$/.test(u.hostname);
    return { url: withScheme, ok: hostOk };
  } catch {
    return { url: withScheme, ok: false };
  }
}

// Host rules evaluated against the hostname only (first match wins).
const LINK_HOST_RULES = [
  [/linkedin\.com$/, "LinkedIn Profile"],
  [/play\.google\.com$|playstore/i, "Google Play Store"],
  [/apps\.apple\.com$|itunes\.apple\.com$|appstore/i, "App Store"],
  [/figma\.com$/, "Figma Design"],
  [/behance\.net$|dribbble\.com$/, "Design Portfolio"],
  [/docs\.google\.com$|drive\.google\.com$|notion\.so$|notion\.site$|readthedocs\.io$|gitbook\.io$/, "Documentation"],
  [/youtu\.be$|youtube\.com$|vimeo\.com$|loom\.com$/, "Video Demo"],
  [/medium\.com$|dev\.to$|hashnode\.|substack\.com$/, "Article"],
  [/arxiv\.org$|doi\.org$|researchgate\.net$|ieeexplore\.ieee\.org$|dl\.acm\.org$|sciencedirect\.com$|pubmed\.|springer\.com$/, "Research Paper"],
  [/vercel\.app$|netlify\.app$|github\.io$|herokuapp\.com$|web\.app$|pages\.dev$|fly\.dev$|onrender\.com$|surge\.sh$|railway\.app$/, "Live Demo"],
  [/chromewebstore\.google\.com$|chrome\.google\.com$|addons\.mozilla\.org$/, "Browser Extension"],
];

// Suggest a professional label for a URL. The fallback is the context default
// (e.g. "Live Project", "Company Website") used for unrecognized domains.
export function autoLinkLabel(rawUrl, fallback = "Website Link") {
  const { url, ok } = normalizeResumeUrl(rawUrl);
  if (!ok) return fallback;
  let host = "", path = "";
  try {
    const u = new URL(url);
    host = u.hostname.toLowerCase().replace(/^www\./, "");
    path = u.pathname.toLowerCase();
  } catch {
    return fallback;
  }
  if (/^(.+\.)?github\.com$/.test(host)) {
    const depth = path.split("/").filter(Boolean).length;
    return depth <= 1 ? "GitHub Profile" : "GitHub Repository";
  }
  for (const [re, label] of LINK_HOST_RULES) if (re.test(host)) return label;
  if (/case[-_\s]?stud/.test(path)) return "Case Study";
  if (/campaign|promo|landing/.test(path)) return "Campaign";
  if (/docs?|documentation|wiki|guide/.test(path)) return "Documentation";
  if (/product|pricing|shop|store/.test(path)) return "Product Page";
  if (/paper|publication|journal|thesis/.test(path)) return "Research Paper";
  return fallback;
}

// All link entries for a resume item. The `links` array is authoritative; a
// legacy `link` string — " | "-joined by the import parser — splits in as
// unlabeled URLs so imported multi-link projects still expand into rows.
export function itemLinks(item) {
  const out = [];
  const seen = new Set();
  const push = (url, label) => {
    const clean = String(url || "").trim();
    if (!clean || seen.has(clean)) return;
    seen.add(clean);
    out.push({ url: clean, label: String(label || "").trim() });
  };
  if (Array.isArray(item?.links)) {
    item.links.forEach((entry) => {
      if (typeof entry === "string") push(entry, "");
      else if (entry && typeof entry === "object") push(entry.url, entry.label);
    });
  }
  String(item?.link || "").split(" | ").forEach((u) => push(u, ""));
  return out;
}

// Common misspellings of the generated label vocabulary — a label captured
// from a CV or typed by hand is corrected word-by-word so an obvious typo
// ("Wesbite Link") never reaches the rendered document.
const LABEL_WORD_FIXES = {
  wesbite: "Website",
  webiste: "Website",
  websit: "Website",
  webaite: "Website",
  githb: "GitHub",
  gihub: "GitHub",
  gthub: "GitHub",
  gitub: "GitHub",
  likdin: "LinkedIn",
  linkdin: "LinkedIn",
  linkedn: "LinkedIn",
  googel: "Google",
  gogle: "Google",
  paly: "Play",
  sore: "Store",
  strore: "Store",
  repostiory: "Repository",
  repsitory: "Repository",
  repoitory: "Repository",
  documenation: "Documentation",
  documention: "Documentation",
  portfoilo: "Portfolio",
  portflio: "Portfolio",
};

export function sanitizeLinkLabel(label) {
  const text = String(label || "").trim();
  if (!text) return text;
  const fixed = text.split(/(\s+)/).map((word) => LABEL_WORD_FIXES[word.toLowerCase()] || word).join("");
  return fixed === text ? text : fixed;
}

// The label to display for a link entry — the user's manual label wins, else
// the auto-detected one, else the context fallback.
export function linkLabel(entry, fallback) {
  const custom = sanitizeLinkLabel(entry?.label);
  if (custom) return custom;
  return autoLinkLabel(entry?.url, fallback);
}

// Write a links array back onto a resume item. `link` stays a " | "-joined
// mirror so import/export/ATS consumers that read the legacy field keep
// working unchanged.
export function applyLinks(item, links) {
  const clean = (links || [])
    .map((e) => ({ url: String(e?.url || "").trim(), label: String(e?.label || "").trim() }))
    .filter((e) => e.url);
  return { ...item, links: clean, link: clean.map((e) => e.url).join(" | ") };
}

// ── Education ─────────────────────────────────────────────────────────────

const UNIVERSITY_LEVEL_RE = /\b(bs|bsc|b\.s\.c?|ba|b\.a\.|bba|be|b\.?e\.?|btech|b\.tech|ms|msc|m\.s\.c?|ma|m\.a\.|mba|m\.b\.a|mphil|m\.phil|phd|ph\.d|doctor|md|m\.d\.|mbbs|llb|bcs|mcs|associate|bachelor|master|undergraduate|postgraduate|graduate|university|degree)\b/i;
const SCHOOL_LEVEL_RE = /\b(matric(?:ulation)?|intermediate|fsc|f\.s\.c|f\.a\.?|ics|i\.?com|d\.?com|o[-\s]?levels?|a[-\s]?levels?|high\s*school|secondary|senior\s*secondary|school|college|ssc|hssc|gce|gcse|10th|12th)\b/i;

// Best-guess level from the entry's own text — used when the user has not
// chosen one explicitly, so old records keep working without a stored level.
export function inferEducationLevel(item) {
  const blob = [item?.degree, item?.school, item?.details].filter(Boolean).join(" ");
  if (UNIVERSITY_LEVEL_RE.test(blob)) return "university";
  if (SCHOOL_LEVEL_RE.test(blob)) return "school";
  return "university";
}

// The level an entry is currently treated as — explicit choice beats inference.
export function educationLevel(item) {
  return item?.level === "school" || item?.level === "university" ? item.level : inferEducationLevel(item);
}

export function formatPercentage(marks, total) {
  const m = parseFloat(marks), t = parseFloat(total);
  if (!Number.isFinite(m) || !Number.isFinite(t) || t <= 0) return "";
  const pct = (m / t) * 100;
  if (pct < 0 || pct > 1000) return "";
  return (Math.round(pct * 10) / 10).toString().replace(/\.0$/, "") + "%";
}

// Display fragments rendered under an education entry in the document preview.
export function educationMeta(item) {
  const bits = [];
  if (educationLevel(item) === "school") {
    const marks = String(item?.marks || "").trim();
    const total = String(item?.totalMarks || "").trim();
    if (marks || total) {
      let line = "Marks " + (marks || "—") + (total ? "/" + total : "");
      const pct = formatPercentage(marks, total);
      if (pct) line += " · " + pct;
      bits.push(line);
    }
    const grade = String(item?.grade || "").trim();
    if (grade) bits.push("Grade " + grade);
  } else {
    const gpa = String(item?.gpa || "").trim();
    const scale = String(item?.gpaScale || "").trim();
    if (gpa) bits.push("GPA " + gpa + (scale ? "/" + scale : ""));
  }
  return bits;
}

// ── Comma-separated list fields ───────────────────────────────────────────

// Raw parse of what the user typed — keeps empty entries so a trailing comma
// survives while the field is being edited.
export function parseCommaList(text) {
  return String(text || "").split(",").map((item) => item.trim());
}

export function cleanCommaList(items) {
  return (items || []).map((item) => String(item || "").trim()).filter(Boolean);
}

// True when two item lists carry the same entries, ignoring empty slots — used
// to tell a real external update apart from the field's own keystroke echo.
export function sameCommaItems(a, b) {
  const ca = cleanCommaList(a), cb = cleanCommaList(b);
  return ca.length === cb.length && ca.every((x, i) => x === cb[i]);
}

// ── Word-level diff for the optimization review ───────────────────────────

function diffTokens(text) {
  return String(text || "").match(/\S+|\s+/g) || [];
}

// LCS over word tokens; all-whitespace tokens compare equal across sides so
// line-wrap differences do not show up as fake edits. Returns parallel
// segment lists: { before: [{text, changed}], after: [{text, changed}] }.
export function wordDiff(before, after) {
  const a = diffTokens(before), b = diffTokens(after);
  const ws = (s) => /^\s+$/.test(s);
  const eq = (x, y) => x === y || (ws(x) && ws(y));
  const n = a.length, m = b.length;
  const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = eq(a[i], b[j]) ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const outA = [], outB = [];
  const push = (list, text, changed) => {
    if (list.length && list[list.length - 1].changed === changed) list[list.length - 1].text += text;
    else list.push({ text, changed });
  };
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (eq(a[i], b[j])) { push(outA, a[i], false); push(outB, b[j], false); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) { push(outA, a[i], true); i++; }
    else { push(outB, b[j], true); j++; }
  }
  while (i < n) push(outA, a[i++], true);
  while (j < m) push(outB, b[j++], true);
  return { before: outA, after: outB };
}
