// Unit tests for the NovexaHub template-cover title layout.
// Uses a proportional fake measure() so the pure JS logic can be verified
// under Node without a real canvas.
import test from "node:test";
import assert from "node:assert/strict";
import {
  COVER_HEIGHT,
  COVER_WIDTH,
  layoutCoverTitle,
  wrapWords,
} from "../src/lib/blogCoverTemplate.js";

// Rough bold-sans average glyph width (~0.55em) — stands in for ctx.measureText.
const measure = (text, size) => text.length * size * 0.55;
const TITLE_MAX_WIDTH = 960;
const TITLE_MAX_LINES = 4;

test("cover output is 16:9", () => {
  assert.equal(COVER_WIDTH / COVER_HEIGHT, 16 / 9);
});

test("wrapWords packs words greedily within the width", () => {
  const lines = wrapWords("one two three four five six", (t) => t.length * 10, 100);
  assert.deepEqual(lines, ["one two", "three four", "five six"].slice(0, lines.length));
  for (const line of lines) assert.ok(line.length * 10 <= 100, `"${line}" fits`);
});

test("wrapWords keeps a too-long single word on its own line", () => {
  const lines = wrapWords("supercalifragilisticexpialidocious ok", (t) => t.length * 10, 100);
  assert.equal(lines[0], "supercalifragilisticexpialidocious");
  assert.equal(lines[1], "ok");
});

test("short titles stay on one line at the largest size", () => {
  const { lines, fontSize } = layoutCoverTitle("A Practical Guide", measure);
  assert.equal(lines.length, 1);
  assert.equal(lines[0], "A Practical Guide");
  assert.ok(fontSize >= 74, "uses a large size");
});

test("long titles shrink and never exceed the line cap", () => {
  const long =
    "How Pakistani Ecommerce Stores Can Reduce Checkout Drop-Off With Better Payment Flows, Faster Pages and Smarter Trust Signals";
  const { lines, fontSize } = layoutCoverTitle(long, measure);
  assert.ok(lines.length <= TITLE_MAX_LINES, `${lines.length} lines`);
  for (const line of lines) {
    assert.ok(measure(line, fontSize) <= TITLE_MAX_WIDTH, `"${line}" fits at ${fontSize}px`);
  }
});

test("extreme titles ellipsize the last line instead of overflowing", () => {
  const extreme = Array.from({ length: 40 }, (_, i) => `word${i}`).join(" ");
  const { lines, fontSize } = layoutCoverTitle(extreme, measure);
  assert.equal(lines.length, TITLE_MAX_LINES);
  const last = lines[lines.length - 1];
  assert.ok(last.endsWith("…"), "last line ellipsized");
  assert.ok(measure(last, fontSize) <= TITLE_MAX_WIDTH, "ellipsized line still fits");
  // All earlier lines contain full words from the title.
  for (const line of lines.slice(0, -1)) assert.ok(line.startsWith("word"));
});

test("empty and whitespace titles fall back to a placeholder", () => {
  for (const title of ["", "   ", "\n\t "]) {
    const { lines } = layoutCoverTitle(title, measure);
    assert.deepEqual(lines, ["Untitled article"]);
  }
});

test("title whitespace is normalized before wrapping", () => {
  const { lines } = layoutCoverTitle("How  we\nbuilt   a store", measure);
  assert.equal(lines[0].includes("  "), false, "no double spaces survive");
});
