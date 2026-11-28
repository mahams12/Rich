import { NextResponse } from "next/server";
import { firebaseProjectId } from "@/lib/firebase/config";

const PROJECT = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || firebaseProjectId;
const API_KEY = process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "";
// FIRESTORE_EMULATOR_HOST is only ever set for local dev/test — prod never defines it.
const FS_HOST = process.env.FIRESTORE_EMULATOR_HOST
  ? `http://${process.env.FIRESTORE_EMULATOR_HOST}`
  : "https://firestore.googleapis.com";
const FS_BASE = `${FS_HOST}/v1/projects/${PROJECT}/databases/(default)/documents`;
const LOOKUP_URL = `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${API_KEY}`;

const MAX_TEXT = 2000;
const IMPORT_LEVELS = ["excellent", "good", "average", "poor"];
const STATUSES = ["new", "reviewed", "actioned", "archived"];

// ── rate limiting ────────────────────────────────────────────────────────────
// Per-IP hourly cap + per-visitor daily cap. In-memory so it applies per
// instance — enough for casual abuse; the dedupe marker below is the durable
// guard and Firestore rules are the hard schema boundary.
const buckets = new Map<string, number[]>();
const hit = (key: string, max: number, windowMs: number) => {
  const now = Date.now();
  const list = (buckets.get(key) || []).filter((t) => now - t < windowMs);
  if (list.length >= max) { buckets.set(key, list); return false; }
  list.push(now);
  buckets.set(key, list);
  return true;
};

const cleanText = (value: unknown, max = MAX_TEXT) =>
  typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s{3,}/g, "  ").trim().slice(0, max) : "";

const cleanEmail = (value: unknown) => {
  const v = cleanText(value, 320).toLowerCase();
  return /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/.test(v) ? v : "";
};

async function sha(value: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(buf)).slice(0, 12).map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function geo(req: Request) {
  try {
    const mod = await import("@opennextjs/cloudflare");
    const ctx = await mod.getCloudflareContext({ async: true });
    const cf = (ctx as unknown as { cf?: { country?: string } }).cf || {};
    return { country: cf.country };
  } catch {
    return { country: req.headers.get("cf-ipcountry") || undefined };
  }
}

interface VerifiedUser { uid: string; email: string; name?: string }
async function verifyIdToken(idToken: string): Promise<VerifiedUser | null> {
  if (!API_KEY || !idToken || idToken.length > 8192) return null;
  try {
    const res = await fetch(LOOKUP_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { users?: { localId?: string; email?: string; displayName?: string }[] };
    const u = data.users?.[0];
    if (!u?.localId) return null;
    return { uid: u.localId, email: (u.email || "").toLowerCase(), name: u.displayName };
  } catch {
    return null;
  }
}

type FsValue = Record<string, unknown>;
function fsFields(obj: Record<string, unknown>) {
  const out: Record<string, FsValue> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === "") continue;
    if (typeof v === "string") out[k] = { stringValue: v };
    else if (typeof v === "number") out[k] = { integerValue: v };
    else if (typeof v === "boolean") out[k] = { booleanValue: v };
  }
  return { fields: out };
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as Record<string, unknown>;
    // Honeypot — bots fill the hidden "website" field. Report success, store nothing.
    if (typeof body.website === "string" && body.website.trim()) {
      return NextResponse.json({ ok: true });
    }
    // Clients measure form-open → submit; instant submissions are bots.
    const elapsed = typeof body.elapsedMs === "number" ? body.elapsedMs : 0;
    if (elapsed > 0 && elapsed < 1200) {
      return NextResponse.json({ ok: true });
    }

    const ip = req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    if (!hit(`ip:${ip}`, 4, 60 * 60 * 1000)) {
      return NextResponse.json({ ok: false, reason: "rate_limited" }, { status: 429 });
    }

    // ── identity ────────────────────────────────────────────────────────────
    // An authenticated submission must carry a Firebase ID token — the server
    // resolves the account itself; client-supplied uid/email is never trusted.
    const bearer = (req.headers.get("authorization") || "").match(/^Bearer\s+(.+)$/i)?.[1] || "";
    const idToken = (typeof body.idToken === "string" ? body.idToken : "") || bearer;
    const verified = await verifyIdToken(idToken);

    const vid = cleanText(body.vid, 64);
    let userType: "authenticated" | "guest";
    let uid: string | undefined;
    let accountEmail: string | undefined;
    if (verified) {
      userType = "authenticated";
      uid = verified.uid;
      accountEmail = verified.email;
    } else {
      userType = "guest";
      if (!vid || vid.length < 8) {
        return NextResponse.json({ ok: false, reason: "missing_identity" }, { status: 400 });
      }
      if (!hit(`vid:${vid}`, 6, 24 * 60 * 60 * 1000)) {
        return NextResponse.json({ ok: false, reason: "rate_limited" }, { status: 429 });
      }
    }

    // ── fields ──────────────────────────────────────────────────────────────
    const rating = typeof body.rating === "number" && Number.isInteger(body.rating) && body.rating >= 1 && body.rating <= 5
      ? body.rating : undefined;
    const importExperience = IMPORT_LEVELS.includes(String(body.importExperience)) ? String(body.importExperience) : undefined;
    const recommend = body.recommend === "yes" || body.recommend === "no" ? body.recommend : undefined;
    const workedWell = cleanText(body.workedWell);
    const problems = cleanText(body.problems);
    const suggestions = cleanText(body.suggestions);
    const email = cleanEmail(body.email);

    const hasContent = Boolean(rating || importExperience || recommend || workedWell || problems || suggestions);
    if (!hasContent) {
      return NextResponse.json({ ok: false, reason: "empty" }, { status: 400 });
    }

    // ── duplicate guard ─────────────────────────────────────────────────────
    // The document ID itself is the dedupe: sha(uid) for signed-in users,
    // sha(vid) for guests. create-if-not-exists makes at most one entry per
    // identity — double-submits, refreshes, or a second submission from the
    // same device fail the exists-check, while a failed write can retry
    // safely because no stray marker is left behind.
    const docId = await sha(`fb:${uid || vid}`);
    const g = await geo(req);
    const entry = {
      rating,
      importExperience,
      workedWell: workedWell || undefined,
      problems: problems || undefined,
      suggestions: suggestions || undefined,
      recommend,
      email: email || undefined,
      uid,
      accountEmail,
      userType,
      vid: vid || undefined,
      status: "new",
      source: "resume-builder",
      country: g.country,
      ipHash: ip !== "unknown" ? await sha(ip + ":nx-f") : undefined,
      createdAt: new Date().toISOString(),
    };
    const res = await fetch(`${FS_BASE}/feedback/${docId}?currentDocument.exists=false`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(fsFields(entry)),
    });
    if (res.status === 409 || res.status === 412) {
      return NextResponse.json({ ok: false, reason: "duplicate" }, { status: 409 });
    }
    if (!res.ok) return NextResponse.json({ ok: false, reason: "store_failed" }, { status: 502 });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}

export const dynamic = "force-dynamic";
