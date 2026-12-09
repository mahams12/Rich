import { NextResponse } from "next/server";
import { site } from "@/data/site";
import { firebaseProjectId } from "@/lib/firebase/config";

const ALERT_TO = "mehihamza1@gmail.com";
const FIRESTORE_DOCS = `https://firestore.googleapis.com/v1/projects/${process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || firebaseProjectId}/databases/(default)/documents`;

// nodemailer can't run on Workers (raw SMTP sockets are unavailable) —
// send through the Brevo HTTP API instead. Set BREVO_API_KEY as a worker secret.
export async function POST(req: Request) {
  const apiKey = process.env.BREVO_API_KEY;
  if (!apiKey) return NextResponse.json({ ok: false, reason: "BREVO_API_KEY not set" }, { status: 200 });
  try {
    const body = (await req.json()) as { type?: string; title?: string; by?: string; id?: string };
    if (body.type === "blog-decision") {
      return NextResponse.json(await notifyBlogDecision(req, apiKey, body.id));
    }
    const res = await sendBrevo(apiKey, {
      sender: { name: "NovexaHub Alerts", email: site.email },
      to: [{ email: ALERT_TO }],
      subject: body.type === "customization" ? "New customization request" : "New blog submission",
      textContent: [
        `Type: ${body.type || "submission"}`,
        `Title: ${body.title || "-"}`,
        `From: ${body.by || "-"}`,
        `Time: ${new Date().toISOString()}`,
        "",
        "Review it in the admin panel.",
      ].join("\n"),
    });
    const result = res.ok ? {} : { status: res.status, error: (await res.text()).slice(0, 300) };
    return NextResponse.json({ ok: res.ok, ...result });
  } catch {
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}

function sendBrevo(apiKey: string, payload: Record<string, unknown>) {
  return fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": apiKey, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

type FirestoreFields = Record<string, { stringValue?: string }>;

function fieldString(fields: FirestoreFields, key: string) {
  const value = fields[key]?.stringValue;
  return typeof value === "string" ? value : "";
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Author-facing email after an admin approves/rejects a submission. The
 * caller's Firebase ID token is forwarded to Firestore — security rules make
 * the doc readable only to admins or the submitter, so the recipient, status,
 * slug and reason always come from the stored doc (never client input) and
 * this route can't be used as an open relay.
 */
async function notifyBlogDecision(req: Request, apiKey: string, id?: string) {
  if (!id || !/^[A-Za-z0-9_-]{1,200}$/.test(id)) return { ok: false, reason: "invalid id" };
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim();
  if (!token) return { ok: false, reason: "missing token" };

  const docUrl = `${FIRESTORE_DOCS}/blogSubmissions/${id}`;
  const docRes = await fetch(docUrl, { headers: { Authorization: `Bearer ${token}` } });
  if (!docRes.ok) return { ok: false, reason: "submission not readable" };
  const doc = (await docRes.json()) as { fields?: FirestoreFields };
  const fields = doc.fields ?? {};

  const status = fieldString(fields, "status");
  const to = fieldString(fields, "email");
  const title = fieldString(fields, "title");
  const author = fieldString(fields, "author") || "there";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) return { ok: false, reason: "no recipient" };
  if (status !== "approved" && status !== "rejected") return { ok: false, reason: "no decision" };
  if (fieldString(fields, "decisionEmailSentAt")) return { ok: true, skipped: "already sent" };

  const slug = fieldString(fields, "publishedSlug");
  const postUrl = /^[a-z0-9-]{1,200}$/.test(slug) ? `${site.url}/blogs/${slug}` : `${site.url}/blogs`;
  const reason = fieldString(fields, "rejectReason");
  const approved = status === "approved";
  const greeting = `Hi ${author},`;

  const textContent = approved
    ? [
        greeting,
        "",
        `Congratulations — your blog "${title}" has been successfully posted to NovexaHub blogs.`,
        "",
        `Read it here: ${postUrl}`,
        "",
        "Keep posting on NovexaHub <3",
        "",
        "— The NovexaHub team",
      ]
    : [
        greeting,
        "",
        `Thanks for submitting "${title}" to NovexaHub blogs.`,
        "",
        "After review, we couldn't publish it this time.",
        ...(reason ? ["", `Reason: ${reason}`] : []),
        "",
        "You're welcome to revise and resubmit — we'd love to read your next draft.",
        "",
        "— The NovexaHub team",
      ];

  const htmlContent = approved
    ? `<p>${escapeHtml(greeting)}</p><p>Congratulations — your blog "<strong>${escapeHtml(title)}</strong>" has been successfully posted to NovexaHub blogs.</p><p><a href="${postUrl}">${postUrl}</a></p><p>Keep posting on NovexaHub &lt;3</p><p>— The NovexaHub team</p>`
    : `<p>${escapeHtml(greeting)}</p><p>Thanks for submitting "${escapeHtml(title)}" to NovexaHub blogs.</p><p>After review, we couldn't publish it this time.${reason ? `<br>Reason: ${escapeHtml(reason)}` : ""}</p><p>You're welcome to revise and resubmit — we'd love to read your next draft.</p><p>— The NovexaHub team</p>`;

  const res = await sendBrevo(apiKey, {
    sender: { name: "NovexaHub Blogs", email: site.email },
    to: [{ email: to, ...(author !== "there" ? { name: author } : {}) }],
    subject: approved ? "Your blog is live on NovexaHub" : "Update on your NovexaHub blog submission",
    textContent: textContent.join("\n"),
    htmlContent,
  });
  if (!res.ok) return { ok: false, status: res.status, error: (await res.text()).slice(0, 300) };

  // Best-effort dedupe marker — saveBlogSubmission clears this field on every
  // write, so a resubmitted article can earn a fresh email on the next decision.
  await fetch(`${docUrl}?updateMask.fieldPaths=decisionEmailSentAt`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ fields: { decisionEmailSentAt: { stringValue: new Date().toISOString() } } }),
  }).catch(() => undefined);

  return { ok: true };
}
