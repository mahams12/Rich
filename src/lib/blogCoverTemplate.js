/**
 * NovexaHub-branded blog cover generator.
 *
 * Draws the same editorial cover language used by the published articles on
 * novexahub.live/blogs — dark ink gradient, hairline grid, terracotta accent
 * bar, letterspaced masthead, bold cream title and the circle/triangle motif
 * from public/blog-cover-fallback.svg — onto a 1600×900 canvas (16:9).
 *
 * Pure JavaScript so the title-layout helpers are unit-testable under Node
 * (see tests/blog-cover-template.test.js) and importable from .tsx code.
 */

export const COVER_WIDTH = 1600;
export const COVER_HEIGHT = 900;

const INK_DEEP = "#17110e";
const INK_WARM = "#302019";
const ACCENT = "#c45c3a";
const ACCENT_LIGHT = "#f29a65";
const CREAM = "#f7efe6";
const CREAM_DIM = "#d4c6ba";
const GOLD = "#e9b18f";

const TITLE_SIZES = [86, 74, 64, 54, 46, 38];
const TITLE_MAX_WIDTH = 960;
const TITLE_MAX_LINES = 4;
const TITLE_LINE_HEIGHT = 1.16;

/**
 * Greedy word-wrap. `measure(text)` must return the rendered width in px for
 * the text at the active font size. Long words that exceed maxWidth on their
 * own are kept whole on a single line (the draw step ellipsizes if needed).
 */
export function wrapWords(text, measure, maxWidth) {
  const words = text.split(/\s+/).filter(Boolean);
  const lines = [];
  let line = "";
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (!line || measure(candidate) <= maxWidth) {
      line = candidate;
    } else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * Pick a title font size and wrapped lines that fit the cover's text zone.
 * Returns { lines, fontSize, lineHeight }. The caller provides
 * `measure(text, fontSize)` so this stays testable without a real canvas.
 * If even the smallest size overflows TITLE_MAX_LINES, the last line is
 * ellipsized so text never spills off the artwork.
 */
export function layoutCoverTitle(title, measure) {
  const clean = String(title || "").replace(/\s+/g, " ").trim() || "Untitled article";
  for (const fontSize of TITLE_SIZES) {
    const lines = wrapWords(clean, (t) => measure(t, fontSize), TITLE_MAX_WIDTH);
    if (lines.length <= TITLE_MAX_LINES) {
      return { lines, fontSize, lineHeight: Math.round(fontSize * TITLE_LINE_HEIGHT) };
    }
  }
  const fontSize = TITLE_SIZES[TITLE_SIZES.length - 1];
  const lines = wrapWords(clean, (t) => measure(t, fontSize), TITLE_MAX_WIDTH).slice(
    0,
    TITLE_MAX_LINES,
  );
  let last = lines[lines.length - 1] || "";
  // Ellipsize the final visible line when the title kept going.
  const full = wrapWords(clean, (t) => measure(t, fontSize), TITLE_MAX_WIDTH);
  if (full.length > TITLE_MAX_LINES) {
    while (last && measure(`${last}…`, fontSize) > TITLE_MAX_WIDTH) {
      last = last.slice(0, -1);
    }
    lines[lines.length - 1] = `${last.trimEnd()}…`;
  }
  return { lines, fontSize, lineHeight: Math.round(fontSize * TITLE_LINE_HEIGHT) };
}

/** Best-effort display font: the site's self-hosted Jakarta when the browser has it loaded. */
export function coverFontStack() {
  let jakarta = "";
  try {
    if (typeof document !== "undefined" && document.fonts) {
      document.fonts.forEach((face) => {
        if (!jakarta && face.status === "loaded" && /jakarta/i.test(face.family)) {
          jakarta = face.family;
        }
      });
    }
  } catch {
    /* FontFaceSet not iterable in some engines */
  }
  return jakarta ? `"${jakarta}", Arial, Helvetica, sans-serif` : "Arial, Helvetica, sans-serif";
}

function drawTrackedText(ctx, text, x, y, tracking) {
  if ("letterSpacing" in ctx) {
    ctx.letterSpacing = `${tracking}px`;
    ctx.fillText(text, x, y);
    ctx.letterSpacing = "0px";
    return;
  }
  let cursor = x;
  for (const ch of text) {
    ctx.fillText(ch, cursor, y);
    cursor += ctx.measureText(ch).width + tracking;
  }
}

function drawMotif(ctx) {
  const cx = 1235;
  const cy = 430;
  // Outer glow disc + concentric rings (from blog-cover-fallback.svg).
  ctx.beginPath();
  ctx.arc(cx, cy, 300, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(196, 92, 58, 0.11)";
  ctx.fill();

  const glow = ctx.createLinearGradient(cx - 240, cy + 240, cx + 240, cy - 240);
  glow.addColorStop(0, ACCENT);
  glow.addColorStop(1, ACCENT_LIGHT);
  ctx.beginPath();
  ctx.arc(cx, cy, 224, 0, Math.PI * 2);
  ctx.strokeStyle = glow;
  ctx.lineWidth = 4;
  ctx.globalAlpha = 0.85;
  ctx.stroke();
  ctx.globalAlpha = 1;

  ctx.beginPath();
  ctx.arc(cx, cy, 162, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(244, 233, 220, 0.32)";
  ctx.lineWidth = 3;
  ctx.stroke();

  // Peak triangle + ink inner triangle.
  ctx.beginPath();
  ctx.moveTo(cx - 200, cy + 88);
  ctx.lineTo(cx, cy - 224);
  ctx.lineTo(cx + 200, cy + 88);
  ctx.closePath();
  ctx.fillStyle = glow;
  ctx.globalAlpha = 0.85;
  ctx.fill();
  ctx.globalAlpha = 1;

  ctx.beginPath();
  ctx.moveTo(cx - 88, cy + 52);
  ctx.lineTo(cx, cy - 100);
  ctx.lineTo(cx + 88, cy + 52);
  ctx.closePath();
  ctx.fillStyle = INK_DEEP;
  ctx.fill();

  // Fading dots, top right.
  [1, 0.5, 0.24].forEach((alpha, i) => {
    ctx.beginPath();
    ctx.arc(1465 + i * 42, 128, 10, 0, Math.PI * 2);
    ctx.fillStyle = ACCENT_LIGHT;
    ctx.globalAlpha = alpha;
    ctx.fill();
    ctx.globalAlpha = 1;
  });
}

/**
 * Draw the complete NovexaHub editorial cover into a 1600×900 (or scaled)
 * context. The text zone stays clear of the decorative right-side motif and
 * long titles shrink/wrap instead of overflowing.
 */
export function drawNovexaCover(ctx, { title, category }) {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  const sx = w / COVER_WIDTH;
  const sy = h / COVER_HEIGHT;
  ctx.save();
  ctx.scale(sx, sy);

  // Background: warm ink gradient + hairline grid.
  const bg = ctx.createLinearGradient(0, 0, COVER_WIDTH, COVER_HEIGHT);
  bg.addColorStop(0, INK_DEEP);
  bg.addColorStop(1, INK_WARM);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, COVER_WIDTH, COVER_HEIGHT);
  ctx.strokeStyle = "rgba(255,255,255,0.05)";
  ctx.lineWidth = 1;
  for (let x = 56; x < COVER_WIDTH; x += 56) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, COVER_HEIGHT);
    ctx.stroke();
  }
  for (let y = 56; y < COVER_HEIGHT; y += 56) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(COVER_WIDTH, y);
    ctx.stroke();
  }

  drawMotif(ctx);

  const fontStack = coverFontStack();
  const measure = (text, size) => {
    ctx.font = `800 ${size}px ${fontStack}`;
    return ctx.measureText(text).width;
  };

  // Masthead.
  ctx.fillStyle = CREAM_DIM;
  ctx.font = `700 27px ${fontStack}`;
  ctx.textBaseline = "alphabetic";
  drawTrackedText(ctx, "NOVEXAHUB JOURNAL", 112, 126, 7);

  // Accent bar.
  ctx.fillStyle = ACCENT;
  if (typeof ctx.roundRect === "function") {
    ctx.beginPath();
    ctx.roundRect(112, 150, 116, 10, 5);
    ctx.fill();
  } else {
    ctx.fillRect(112, 150, 116, 10);
  }

  // Title block — vertically centered in the clear zone left of the motif.
  const { lines, fontSize, lineHeight } = layoutCoverTitle(title, measure);
  const blockTop = 205;
  const blockBottom = 660;
  const blockHeight = lines.length * lineHeight;
  let baseline = blockTop + Math.max(0, (blockBottom - blockTop - blockHeight) / 2) + fontSize * 0.82;
  ctx.fillStyle = CREAM;
  ctx.font = `800 ${fontSize}px ${fontStack}`;
  for (const line of lines) {
    ctx.fillText(line, 112, baseline);
    baseline += lineHeight;
  }

  // Divider + category footer.
  ctx.fillStyle = "rgba(196, 92, 58, 0.9)";
  ctx.fillRect(112, 742, TITLE_MAX_WIDTH * 0.32, 3);

  ctx.fillStyle = GOLD;
  ctx.font = `700 25px ${fontStack}`;
  const label = String(category || "Insights").replace(/-/g, " ").toUpperCase().slice(0, 42);
  drawTrackedText(ctx, label, 112, 806, 6);
  ctx.fillStyle = "rgba(212, 198, 186, 0.75)";
  drawTrackedText(ctx, "NOVEXAHUB.LIVE", 112, 852, 5);

  ctx.restore();
}

/**
 * Render the template cover to a JPEG File ready for the standard
 * submission-cover upload flow (same storage path as custom uploads).
 */
export async function generateTemplateCoverFile(title, category) {
  const canvas = document.createElement("canvas");
  canvas.width = COVER_WIDTH;
  canvas.height = COVER_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not generate the cover in this browser.");
  try {
    if (document.fonts?.ready) await document.fonts.ready;
  } catch {
    /* proceed with fallback fonts */
  }
  drawNovexaCover(ctx, { title, category });
  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob(
      (result) => (result ? resolve(result) : reject(new Error("Could not encode the cover."))),
      "image/jpeg",
      0.9,
    );
  });
  if (blob.size > 5 * 1024 * 1024) throw new Error("Generated cover is unexpectedly large.");
  return new File([blob], "novexahub-cover.jpg", { type: "image/jpeg" });
}
