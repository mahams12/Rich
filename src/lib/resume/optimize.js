// Resume Studio — writer-first resume optimization.
// Pure JS (no DOM/React) — unit-testable in Node, usable in browser and API.
//
// Philosophy: a resume describes actual work, it is not a keyword container.
// Two operations only:
//   A) Writing improvement — verbs, structure, clarity, dedupe. Never changes
//      factual meaning. Works with or without a JD.
//   B) JD alignment — terminology already evidenced in the resume may be
//      surfaced into the Skills list; a JD term is never injected into prose.
// A JD term without direct evidence is a skill gap — reported, never claimed.
// There is deliberately NO practice→tool inference (GitHub Actions ≠ CI/CD
// experience, Firebase ≠ AWS, real-time messaging ≠ WebRTC).

import {
  analyzeJobDescription,
  canonicalTerm,
  displayTerm,
  extractResumeKeywords,
  keywordSub,
  matchKeywordsToResume,
  normalizeTermText,
  resolveEngineTerm,
  termVariants,
} from "./keywords.js";

const PRIORITY_RANK = { critical: 0, high: 1, medium: 2, nice: 3 };

// ── Helpers ─────────────────────────────────────────────────────────────────

// Are two terms the same canonical skill ("REST APIs" ≡ "rest")?
function sameTerm(a, b) {
  const ca = canonicalTerm(a), cb = canonicalTerm(b);
  if (!ca || !cb) return false;
  if (ca === cb) return true;
  return (" " + ca + " ").includes(" " + cb + " ") || (" " + cb + " ").includes(" " + ca + " ");
}

// Canonical term set extracted from any text blob (an entry's own evidence).
function termsIn(text) {
  const set = new Set();
  for (const e of analyzeJobDescription(text)) set.add(e.term);
  return set;
}

const DISPLAY_ORDER = (a, b) =>
  (PRIORITY_RANK[a.priority] ?? 4) - (PRIORITY_RANK[b.priority] ?? 4)
  || ({ technical: 0, competency: 1, soft: 2, role: 3 }[a.category] ?? 4) - ({ technical: 0, competency: 1, soft: 2, role: 3 }[b.category] ?? 4);

// ── Rewriters ───────────────────────────────────────────────────────────────

// Gerund → past tense for opener rewrites. "Responsible for designing X"
// must become "Designed X" — a bare "Owned designing X" is ungrammatical.
// Irregular verbs are mapped; regular -ing forms strip + add -ed.
const GERUND_PAST = {
  building: "Built", writing: "Wrote", leading: "Led", running: "Ran",
  making: "Made", driving: "Drove", growing: "Grew", overseeing: "Oversaw",
  founding: "Founded", teaching: "Taught", bringing: "Brought", thinking: "Thought",
  winning: "Won", doing: "Did", taking: "Took", speaking: "Spoke",
  selling: "Sold", giving: "Gave", going: "Went", holding: "Held",
  keeping: "Kept", leaving: "Left", setting: "Set", putting: "Put",
  cutting: "Cut", splitting: "Split", broadcasting: "Broadcast",
  forecasting: "Forecast", spearheading: "Spearheaded", getting: "Got",
};
function gerundToPast(word) {
  const w = String(word || "").toLowerCase();
  if (GERUND_PAST[w]) return GERUND_PAST[w];
  if (!/^[a-z]{4,}ing$/.test(w)) return null;
  const stem = w.slice(0, -3);
  // Doubled consonant stays doubled (debugging→debugged), vowel stems are unsafe.
  if (stem.length < 3 || /[aeiouy]$/.test(stem)) return null;
  const cand = stem + "ed";
  return cand[0].toUpperCase() + cand.slice(1);
}

// A leading chain of gerunds: "designing, developing, and maintaining".
const GERUND_CHAIN_RE = /^\w+ing\b(?:(?:\s*,\s*(?:and\s+)?|\s+and\s+|\s*&\s*)\w+ing\b)*/i;
const GERUND_SPLIT_RE = /(\s*,\s*(?:and\s+)?|\s+and\s+|\s*&\s*)/i;

// Openers that may be followed by a gerund — convert the gerund chain to past
// tense ("Responsible for designing X" → "Designed X"). When no gerund (or an
// unconvertible one) follows, `fallback` supplies the plain replacement:
//   null    → drop the prefix and keep the rest as-is
//   string  → replace the prefix with that verb phrase
const GERUND_OPENERS = [
  [/^(?:was |were |is |am )?responsible for\s+/i, "Owned "],
  [/^(?:was |were |is |am )?involved in\s+/i, "Contributed to "],
  [/^(?:was |were |is |am )?tasked with\s+/i, "Assigned "],
  [/^(?:was |were |is |am )?assigned to\s+/i, "Assigned "],
  [/^(?:was |were |is |am )?in charge of\s+/i, "Led "],
  [/^(?:was |were |is |am )?charged with\s+/i, "Assigned "],
  [/^(?:was |were |is |am )?part of (?:a |the )?team(?: that| which)?\s+/i, "Contributed to "],
  [/^(?:my )?(?:duties|responsibilities|role) included\s+/i, null],
];

// Weak bullet openers → strong action verbs. Case preserved by the caller.
const VERB_UPGRADES = [
  [/^worked on\b/i, "Developed"],
  [/^worked with\b/i, "Collaborated with"],
  [/^worked closely with\b/i, "Collaborated with"],
  [/^helped (?:to )?(?:build|develop|create|design|implement|ship|launch|improve|maintain)\b/i, "Contributed to"],
  [/^helped\b/i, "Contributed to"],
  [/^assisted (?:in|with)\b/i, "Supported"],
  [/^assisted\b/i, "Supported"],
  [/^was part of\b/i, "Contributed to"],
  [/^took part in\b/i, "Contributed to"],
  [/^participated in\b/i, "Contributed to"],
  [/^made\b/i, "Built"],
  [/^did\b/i, "Delivered"],
  [/^handled\b/i, "Managed"],
  [/^used\b/i, "Leveraged"],
  [/^got\b/i, "Achieved"],
  [/^successfully\s+/i, ""],
  [/^i (built|developed|created|designed|led|managed|implemented|improved|shipped|launched|delivered|architected|migrated|automated|integrated|deployed|optimized|optimised|maintained|wrote|engineered|scaled|drove)\b/i, (m) => m[1].charAt(0).toUpperCase() + m[1].slice(1)],
  [/^i\s+/i, ""],
];

// ── Writers ─────────────────────────────────────────────────────────────────
// Operation A: improve the writing of what exists. These passes never add a
// technology, a claim, or a keyword — only verbs, structure and clarity.

// Stylistic polish applied anywhere in a line; each rule names itself for `why`.
const POLISH_RULES = [
  [/\bin order to\b/gi, "to", '"in order to" → "to"'],
  [/\bdue to the fact that\b/gi, "because", '"due to the fact that" → "because"'],
  [/\butilized\b/gi, "used", '"utilized" → "used"'],
  [/\butilizes\b/gi, "uses", '"utilizes" → "uses"'],
  [/\butilizing\b/gi, "using", '"utilizing" → "using"'],
  [/\butilize\b/gi, "use", '"utilize" → "use"'],
  [/\b(?:very|really|extremely|simply)\s+/gi, "", "removed filler adverb"],
  // A capitalized article mid-sentence is a typo, not a proper noun —
  // the lookahead guards acronyms ("A/B", "A Team") and names.
  [/,\s+A\s+(?=[a-z])/g, ", a ", 'casing: ", A" → ", a"'],
];

// Rewrite the line's opener when a weak-opener pattern matches. Gerund
// chains convert every verb ("responsible for designing, developing and
// maintaining" → "Designed, developed and maintained"); when any gerund
// can't convert, the prefix fallback keeps the sentence grammatical.
function rewriteOpener(text) {
  for (const [re, fallback] of GERUND_OPENERS) {
    const m = text.match(re);
    if (!m) continue;
    const rest = text.slice(m[0].length);
    const chain = rest.match(GERUND_CHAIN_RE);
    if (chain) {
      const segs = chain[0].split(GERUND_SPLIT_RE);
      const verbs = segs.map((seg, i) => {
        if (i % 2 !== 0) return seg;
        const v = gerundToPast(seg);
        // Only the sentence-start verb is capitalized — the rest of the
        // chain stays lowercase ("Designed, developed, and maintained").
        return i === 0 ? v : v && v.toLowerCase();
      });
      if (verbs.every((v) => v != null)) {
        const head = verbs.join("");
        const named = verbs.filter((_, i) => i % 2 === 0).join(", ");
        return { text: head + rest.slice(chain[0].length), note: `verb: "${m[0].trim()} ${chain[0]}" → "${named}"` };
      }
      // Unconvertible gerund — drop the prefix into a grammatical participle
      // opener ("Responsible for researching X" → "Researching X"). A verb
      // phrase fallback would read awkwardly before a gerund.
      if (fallback == null || fallback.trim() === "Owned") {
        const head = chain[0][0].toUpperCase() + chain[0].slice(1);
        return { text: head + rest.slice(chain[0].length), note: `verb: dropped "${m[0].trim()}"` };
      }
      return { text: text.replace(re, fallback), note: `verb: ${m[0].trim()} → ${fallback.trim()}` };
    }
    if (fallback == null) return null; // "duties included React" — leave it
    return { text: text.replace(re, fallback), note: `verb: ${m[0].trim()} → ${fallback.trim()}` };
  }
  for (const [re, repl] of VERB_UPGRADES) {
    if (re.test(text)) {
      // Function repls expect a match-array (m[1] = first group); adapt the
      // replace callback's (match, g1…) args into that shape.
      const next = text.replace(re, typeof repl === "function" ? (...a) => repl(a) : repl);
      if (next !== text) {
        return { text: next.trim(), note: "verb: " + text.match(re)[0] + " → " + (typeof repl === "function" ? repl(text.match(re)) : repl) };
      }
    }
  }
  return null;
}

// Improve one bullet line: stronger opener, style polish, punctuation.
// The factual content is never touched.
function improveBullet(line) {
  const m = line.match(/^(\s*[-•●▪◦‣*·–—]*\s*)(.*)$/);
  const marker = m[1];
  let text = m[2].trim();
  const why = [];
  if (!text) return { after: line, why };

  const opener = rewriteOpener(text);
  if (opener && opener.text !== text) {
    why.push(opener.note);
    text = opener.text;
  }
  for (const [re, repl, note] of POLISH_RULES) {
    if (re.test(text)) {
      const next = text.replace(re, repl).replace(/\s{2,}/g, " ");
      if (next !== text) { why.push(note); text = next.trim(); }
    }
  }
  // Proper-noun casing: a lexicon technology written lowercase is normalized
  // to its display form ("react" → "React", "ci/cd" → "CI/CD"). Same term,
  // same claim — only the capitalization is corrected. Competencies, roles
  // and soft skills are never title-cased mid-sentence.
  const TECH_SUBS = new Set(["languages", "web", "runtimes", "frameworks", "databases", "infrastructure", "platforms", "tools", "apis", "security"]);
  for (const t of termsIn(text)) {
    if (!TECH_SUBS.has(keywordSub(t))) continue;
    const disp = displayTerm(t);
    if (disp.toLowerCase() !== t.toLowerCase()) continue; // display adds words — would change meaning
    for (const v of termVariants(t)) {
      if (v.toLowerCase() !== disp.toLowerCase()) continue; // variant adds/drops characters — not pure casing
      const re = new RegExp(`\\b${v.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "gi");
      if (!re.test(text)) continue;
      const next = text.replace(re, (m) => (m === disp ? m : disp));
      if (next !== text) { text = next; why.push(`casing: ${v} → ${disp}`); }
      break;
    }
  }
  if (/^[a-z]/.test(text)) { text = text[0].toUpperCase() + text.slice(1); why.push("capitalized sentence start"); }
  if (/\w{3,}(?:\s+\S+){2,}\s*$/.test(text) && !/[.!?;:—–]$/.test(text)) { text += "."; why.push("added terminal punctuation"); }
  // Whitespace/punctuation-only differences are not worth a review row —
  // a normalized line that matches the original must not surface as a
  // suggestion. Letter case is preserved in the comparison, so casing
  // fixes ("api" → "API") and word changes still count as real changes.
  const squash = (s) => s.replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const after = marker + text;
  if (squash(after) === squash(line)) return { after: line, why: [] };
  return { after, why };
}

// Synonym alternates for repeated bullet openers inside one entry — a wall
// of "Developed … Developed … Developed …" reads monotonously; synonyms keep
// the claim identical while varying the verb.
const OPENER_SYNONYMS = {
  developed: ["Engineered", "Created", "Built"],
  built: ["Developed", "Engineered", "Created"],
  created: ["Developed", "Built", "Produced"],
  engineered: ["Developed", "Architected"],
  designed: ["Architected", "Developed", "Built"],
  implemented: ["Delivered", "Built", "Developed"],
  delivered: ["Shipped", "Launched", "Developed"],
  launched: ["Shipped", "Delivered"],
  shipped: ["Delivered", "Launched"],
  managed: ["Led", "Oversaw", "Directed"],
  led: ["Managed", "Directed", "Drove"],
  improved: ["Enhanced", "Optimized", "Strengthened"],
  maintained: ["Managed", "Sustained", "Operated"],
  wrote: ["Authored", "Drafted", "Composed"],
  tested: ["Validated", "Verified"],
};

// Improve an entry's bullet block: per-line polish + exact-duplicate removal
// + opener variety across the entry's own lines.
function improveDetails(details) {
  if (!String(details || "").trim()) return null;
  const seen = new Set();
  const seenOpeners = new Map();
  const why = [];
  const lines = [];
  let dropped = 0;
  for (const line of String(details).split("\n")) {
    const r = improveBullet(line);
    // Dedupe BEFORE varying the opener — two identical bullets must be
    // dropped, not kept as re-worded duplicates of the same claim.
    const norm = normalizeTermText(r.after).trim();
    if (norm && seen.has(norm)) { dropped++; continue; }
    if (norm) seen.add(norm);
    const om = r.after.match(/^(\s*[-•●▪◦‣*·–—]*\s*)(\w+)/);
    if (om) {
      const word = om[2].toLowerCase();
      const count = seenOpeners.get(word) || 0;
      seenOpeners.set(word, count + 1);
      const syn = OPENER_SYNONYMS[word];
      if (count >= 1 && syn) {
        const alt = syn[Math.min(count - 1, syn.length - 1)];
        r.after = om[1] + alt + r.after.slice(om[0].length);
        r.why.push(`varied repeated opener: ${om[2]} → ${alt}`);
      }
    }
    why.push(...r.why);
    lines.push(r.after);
  }
  if (dropped) why.push(`removed ${dropped} duplicate line${dropped > 1 ? "s" : ""}`);
  const after = lines.join("\n");
  if (after === details) return null;
  return { before: details, after, why };
}

// Summary polish only — tighten style and punctuation. Never appends a
// keyword sentence, never extends a tech list with JD terms.
function improveSummary(original) {
  const text = String(original || "").trim();
  if (!text) return null;
  const why = [];
  let out = text.replace(/\s*\n\s*/g, " ").replace(/\s{2,}/g, " ").trim();
  for (const [re, repl, note] of POLISH_RULES) {
    if (re.test(out)) {
      const next = out.replace(re, repl).replace(/\s{2,}/g, " ");
      if (next !== out) { why.push(note); out = next.trim(); }
    }
  }
  if (/^[a-z]/.test(out)) { out = out[0].toUpperCase() + out.slice(1); why.push("capitalized sentence start"); }
  if (!/[.!?]$/.test(out)) { out += "."; why.push("added terminal punctuation"); }
  // Whitespace/punctuation-only diffs are not worth a review row.
  const squash = (s) => s.replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  if (squash(out) === squash(text)) return null;
  return { before: original, after: out, why };
}

// Operation B: the only place a JD term may be ADDED is the Skills list, and
// only when the resume already evidences that exact term elsewhere — the
// candidate claims the technology, it just is not listed yet. Canonically
// dedupes the existing list as it goes.
function surfaceSkills(existing, present) {
  const out = [];
  for (const s of existing || []) {
    const clean = String(s || "").trim();
    if (clean && !out.some((o) => sameTerm(o, clean))) out.push(clean);
  }
  const surfaced = [];
  for (const c of present || []) {
    if (c.category === "soft" || c.category === "role") continue;
    const sub = keywordSub(c.term);
    if (sub === "roles" || sub === "professional") continue;
    if (out.length >= 35) break;
    if (out.some((s) => sameTerm(s, c.term))) continue;
    out.push(c.display);
    surfaced.push(c);
  }
  return { after: out, surfaced };
}

// ── Plan builder ────────────────────────────────────────────────────────────

// Resolve JD surface terms (possibly Gemini forms like "CI/CD pipelines")
// onto canonical engine entries so evidence matching stays deterministic.
export function resolveJdEntries(terms, details = [], localEntries = []) {
  const det = new Map();
  for (const d of details || []) if (d?.term) det.set(d.term, d);
  const seen = new Set();
  const out = [];
  for (const raw of terms || []) {
    const d = det.get(raw);
    const eng = resolveEngineTerm(raw, localEntries) || (d ? resolveEngineTerm(d.term, localEntries) : null);
    const term = eng?.term || canonicalTerm(raw) || normalizeTermText(raw);
    if (!term || seen.has(term)) continue;
    seen.add(term);
    out.push({
      term,
      surface: raw,
      category: eng?.category || d?.category || "technical",
      priority: eng?.priority || d?.priority || "medium",
    });
  }
  return out;
}

// Build the optimization plan for a resume + (optional) JD entries.
// Operation A (writing) runs with or without a JD; Operation B (skills
// surfacing + relevance notes) only when JD entries are provided.
// Returns { changes, incorporated, incorporable, unsupported, matched,
//           missing, stats } — incorporated = terms surfaced into Skills.
export function buildOptimizationPlan(resume, jdEntries = []) {
  const rk = extractResumeKeywords(resume);
  const resumeText = rk.sectionText;
  const { matched, missing } = matchKeywordsToResume(jdEntries, resumeText);

  // Canonical evidence index: term → {areas, evidence}
  const evIndex = new Map();
  for (const e of rk.entries) {
    if (!evIndex.has(e.term)) evIndex.set(e.term, { areas: e.areas, evidence: e.evidence });
  }

  // Direct evidence only. A matched term is present; a missing term is a
  // genuine skill gap — no practice→tool inference, ever.
  const incorporable = matched.map((entry) => {
    const ev = evIndex.get(entry.term) || evIndex.get(canonicalTerm(entry.term));
    return {
      ...entry, display: displayTerm(entry.term), via: "present",
      evidence: ev?.evidence || "", areas: ev?.areas || [],
    };
  }).sort(DISPLAY_ORDER);
  const unsupported = missing.map((entry) => ({
    ...entry, display: displayTerm(entry.term), reason: "No evidence in the resume — genuine skill gap",
  })).sort(DISPLAY_ORDER);
  const jdCanon = new Set(jdEntries.map((e) => canonicalTerm(e.term) || e.term));
  const jdRelevant = (text) => {
    const inText = termsIn(text);
    return [...inText].filter((t) => jdCanon.has(t) || jdCanon.has(canonicalTerm(t))).map((t) => displayTerm(t));
  };

  const changes = [];
  const p = resume.profile || {};

  // Professional summary — polish only; no change is proposed unless the
  // writing actually improves.
  const sum = improveSummary(p.summary);
  if (sum) {
    changes.push({
      id: "summary", section: "summary", label: "Professional summary",
      before: sum.before, after: sum.after,
      original: sum.before, suggested: sum.after,
      why: sum.why, jdRelevance: jdRelevant(sum.after),
      evidence: sum.before, terms: [], kind: "rewrite",
      apply: (draft) => { draft.profile = { ...draft.profile, summary: sum.after }; },
    });
  }

  // Experience — per-bullet improvements.
  (resume.experience || []).forEach((item, i) => {
    const plan = improveDetails(item.details);
    if (plan) {
      const label = [item.role, item.company].filter(Boolean).join(" · ") || "Experience " + (i + 1);
      changes.push({
        id: "exp-" + i, section: "experience", index: i, label,
        before: plan.before, after: plan.after,
        original: plan.before, suggested: plan.after,
        why: plan.why, jdRelevance: jdRelevant(plan.after),
        evidence: `Work Experience — ${label}`, terms: [], kind: "rewrite",
        apply: (draft) => { draft.experience = draft.experience.map((e, j) => j === i ? { ...e, details: plan.after } : e); },
      });
    }
  });

  // Projects — same pass.
  (resume.projects || []).forEach((item, i) => {
    const plan = improveDetails(item.details);
    if (plan) {
      const label = item.name || "Project " + (i + 1);
      changes.push({
        id: "proj-" + i, section: "projects", index: i, label,
        before: plan.before, after: plan.after,
        original: plan.before, suggested: plan.after,
        why: plan.why, jdRelevance: jdRelevant(plan.after),
        evidence: `Projects — ${label}`, terms: [], kind: "rewrite",
        apply: (draft) => { draft.projects = draft.projects.map((e, j) => j === i ? { ...e, details: plan.after } : e); },
      });
    }
  });

  // Skills — surface JD terms the resume already evidences elsewhere, and
  // remove canonical duplicates. The only place a term may be "added".
  const surf = surfaceSkills(resume.skills || [], incorporable);
  const deduped = (resume.skills || []).filter((s) => String(s || "").trim()).length !== surf.after.length - surf.surfaced.length;
  if (surf.surfaced.length || deduped) {
    changes.push({
      id: "skills", section: "skills", label: "Skills list",
      before: (resume.skills || []).join(" · ") || "(empty)",
      after: surf.after.join(" · "),
      original: (resume.skills || []).join(" · ") || "(empty)",
      suggested: surf.after.join(" · "),
      why: [
        ...(surf.surfaced.length ? [`surface ${surf.surfaced.length} technolog${surf.surfaced.length > 1 ? "ies" : "y"} already evidenced in your resume`] : []),
        ...(deduped ? ["remove duplicate entries"] : []),
      ],
      jdRelevance: surf.surfaced.map((c) => c.display),
      evidence: surf.surfaced.map((c) => `${c.display} — evidenced in ${(c.areas || []).join(", ") || "resume"}`).join("\n"),
      terms: surf.surfaced, kind: "skills", afterList: surf.after,
      apply: (draft) => { draft.skills = [...surf.after]; },
    });
  }

  return {
    changes,
    incorporated: surf.surfaced,
    incorporable,
    unsupported,
    matched: matched.map((e) => e.term),
    missing: missing.map((e) => e.term),
    stats: {
      matched: matched.length,
      missing: missing.length,
      supported: 0,
      unsupported: unsupported.length,
      surfaced: surf.surfaced.length,
      changes: changes.length,
    },
  };
}

// Apply selected plan changes — returns a NEW resume object (original kept
// intact for undo). Only ids in `selected` are applied.
export function applyOptimizationPlan(resume, plan, selectedIds) {
  const ids = new Set(selectedIds || plan.changes.map((c) => c.id));
  const draft = { ...resume, profile: { ...(resume.profile || {}) } };
  for (const ch of plan.changes) {
    if (ids.has(ch.id)) ch.apply(draft);
  }
  return draft;
}

// ── User-directed gap claiming ─────────────────────────────────────────────
// A skill gap is never auto-claimed — but when the user says "I do have this,
// put it here", the term may be added. Two destinations only: the Skills list,
// or a specific project's details paragraph (woven in, not appended raw).

// "A" / "A and B" / "A, B, and C"
function joinEnglishList(items) {
  const list = items.filter(Boolean);
  if (list.length <= 1) return list[0] || "";
  if (list.length === 2) return list[0] + " and " + list[1];
  return list.slice(0, -1).join(", ") + ", and " + list[list.length - 1];
}

// Clause phrasing per gap category — a technology is "built with", a practice
// or competency is "applied". Returns the full sentence(s) to append.
export function gapClauseFor(entries) {
  const PREFIX = { technical: "Built with", competency: "Applied", soft: "Demonstrated", role: "Experienced with" };
  const groups = new Map();
  for (const e of entries || []) {
    // Practice-like terms ("code review", "git workflows") are lexicon-
    // technical but read as practices in prose — phrase them "Applied".
    const cat = e.category === "technical" && e.term && ["engineering", "professional"].includes(keywordSub(e.term))
      ? "competency"
      : PREFIX[e.category] ? e.category : "technical";
    if (!groups.has(cat)) groups.set(cat, []);
    groups.get(cat).push(e.display);
  }
  return [...groups.entries()].map(([cat, displays]) => `${PREFIX[cat]} ${joinEnglishList(displays)}.`).join(" ");
}

// Weave claimed terms into a project's details paragraph: appended as a
// closing sentence after the last line's terminal punctuation. Terms already
// named in the text are skipped so nothing is claimed twice.
export function weaveTermsIntoDetails(details, entries) {
  const text = String(details || "").trim();
  const lower = text.toLowerCase();
  const fresh = (entries || []).filter((e) => e.display && !lower.includes(e.display.toLowerCase()));
  if (!fresh.length) return text;
  const clause = gapClauseFor(fresh);
  if (!text) return clause;
  const lines = text.split("\n");
  let i = lines.length - 1;
  while (i > 0 && !lines[i].trim()) i--;
  lines[i] = lines[i].trimEnd() + (/[.!?…:]$/.test(lines[i].trim()) ? " " : ". ") + clause;
  return lines.join("\n");
}

// Apply user-chosen gap placements — [{ term, dest }] where dest is "skills"
// or "proj-<index>". Returns a NEW resume; unknown terms/dests are ignored.
export function applyGapPlacements(resume, plan, placements = []) {
  const byTerm = new Map((plan?.unsupported || []).map((u) => [u.term, u]));
  const grouped = new Map();
  for (const p of placements || []) {
    const u = byTerm.get(p?.term);
    if (!u || !p.dest) continue;
    if (!grouped.has(p.dest)) grouped.set(p.dest, []);
    grouped.get(p.dest).push(u);
  }
  if (!grouped.size) return resume;
  const draft = { ...resume };
  for (const [dest, entries] of grouped) {
    if (dest === "skills") {
      const out = [...(draft.skills || [])];
      for (const e of entries) if (!out.some((s) => sameTerm(s, e.display))) out.push(e.display);
      draft.skills = out;
    } else if (dest.startsWith("proj-")) {
      const i = parseInt(dest.slice(5), 10);
      if (Number.isInteger(i) && draft.projects?.[i]) {
        draft.projects = draft.projects.map((p, j) =>
          j === i ? { ...p, details: weaveTermsIntoDetails(p.details, entries) } : p);
      }
    }
  }
  return draft;
}
