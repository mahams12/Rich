"use client";

import Link from "next/link";
import { FormEvent, useEffect, useRef, useState } from "react";
import { useApp } from "@/components/providers/AppProvider";
import { Badge, Button, Field, Section, inputClass } from "@/components/ui/Button";
import { TemplateCoverPreview } from "@/components/blog/TemplateCover";
import { uid } from "@/lib/format";

type CoverMode = "upload" | "template";

interface CoverState {
  /** Final stored URL (Firebase download URL or inline data URL). */
  url: string;
  /** Local object URL for instant preview while the upload is in flight. */
  previewUrl: string;
  fileName: string;
  progress: number | null;
  error: string;
  /** Stored URL is an inline data URL — live storage was unreachable. */
  inline: boolean;
}

const EMPTY_COVER: CoverState = {
  url: "",
  previewUrl: "",
  fileName: "",
  progress: null,
  error: "",
  inline: false,
};

type Phase = "idle" | "cover" | "saving";

export function SubmitBlogView() {
  const { user, ready, submitBlogPost, submissions, toast } = useApp();
  const lastPhone = user ? submissions.find((item) => item.email === user.email && item.phone)?.phone : undefined;

  const [sent, setSent] = useState("");
  const [fields, setFields] = useState({ title: "", excerpt: "", content: "", tags: "", phone: "" });
  const [mode, setMode] = useState<CoverMode>("upload");
  const [cover, setCover] = useState<CoverState>(EMPTY_COVER);
  const [phase, setPhase] = useState<Phase>("idle");
  const [formError, setFormError] = useState("");
  /** One per submission — doubles as the Firestore doc id and the storage folder. */
  const [submissionKey, setSubmissionKey] = useState(() => uid("sub"));
  /** Monotonic token so a late-resolving upload can't clobber a newer pick. */
  const uploadSeq = useRef(0);
  const pendingFile = useRef<File | null>(null);
  const fileInput = useRef<HTMLInputElement | null>(null);
  const previewUrlRef = useRef("");

  const busy = phase !== "idle";
  const firstTag = fields.tags.split(",")[0]?.trim() || "Insights";

  useEffect(() => {
    if (lastPhone && !fields.phone) setFields((f) => ({ ...f, phone: lastPhone }));
  }, [lastPhone, fields.phone]);

  useEffect(() => {
    previewUrlRef.current = cover.previewUrl;
  }, [cover.previewUrl]);

  useEffect(
    () => () => {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    },
    [],
  );

  function patch(key: keyof typeof fields) {
    return (e: { target: { value: string } }) =>
      setFields((f) => ({ ...f, [key]: e.target.value }));
  }

  async function onFile(file?: File) {
    if (!file) return;
    pendingFile.current = file;
    const seq = ++uploadSeq.current;
    setCover((current) => {
      if (current.previewUrl) URL.revokeObjectURL(current.previewUrl);
      return {
        url: "",
        previewUrl: URL.createObjectURL(file),
        fileName: file.name,
        progress: 0,
        error: "",
        inline: false,
      };
    });
    try {
      const { uploadSubmissionCover } = await import("@/lib/firebase/storage");
      const url = await uploadSubmissionCover(file, submissionKey, {
        onProgress: (ratio) => {
          if (seq === uploadSeq.current) {
            setCover((current) => ({ ...current, progress: ratio }));
          }
        },
      });
      if (seq !== uploadSeq.current) return;
      setCover((current) => {
        if (current.previewUrl) URL.revokeObjectURL(current.previewUrl);
        return {
          ...current,
          url,
          previewUrl: "",
          progress: null,
          inline: url.startsWith("data:"),
          error: "",
        };
      });
      toast(
        url.startsWith("data:")
          ? "Photo attached — live storage was unreachable, so a compressed copy is saved with the article"
          : "Photo uploaded",
      );
    } catch (error) {
      if (seq !== uploadSeq.current) return;
      const { firebaseErrorMessage } = await import("@/lib/firebase/errors");
      setCover((current) => ({ ...current, progress: null, error: firebaseErrorMessage(error) }));
    }
  }

  function removeCover() {
    uploadSeq.current += 1;
    pendingFile.current = null;
    setCover((current) => {
      if (current.previewUrl) URL.revokeObjectURL(current.previewUrl);
      return EMPTY_COVER;
    });
    if (fileInput.current) fileInput.current.value = "";
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || busy) return;
    setFormError("");

    const title = fields.title.trim();
    const excerpt = fields.excerpt.trim();
    const content = fields.content.trim();
    const phone = fields.phone.trim();
    const tags = fields.tags.split(",").map((tag) => tag.trim()).filter(Boolean);

    if (title.length < 10) { setFormError("Title needs at least 10 characters."); return; }
    if (excerpt.length < 30) { setFormError("Summary needs at least 30 characters — 1–2 sentences."); return; }
    if (content.length < 200) { setFormError("Article body needs at least 200 characters."); return; }
    if (!phone) { setFormError("Mobile/WhatsApp number is required for reward payouts."); return; }
    if (mode === "upload" && cover.progress !== null) {
      setFormError("Your cover is still uploading — wait for it to finish.");
      return;
    }
    if (mode === "upload" && !cover.url) {
      setFormError(
        cover.error
          ? `The cover photo isn't attached — ${cover.error}`
          : "Cover photo is required — upload an image, or choose the NovexaHub template instead.",
      );
      return;
    }

    setPhase("cover");
    try {
      // Catch stale app sessions before they surface as permission errors.
      const { getFirebaseAuth } = await import("@/lib/firebase/client");
      if (getFirebaseAuth() && !getFirebaseAuth()?.currentUser) {
        setFormError(
          "Your sign-in session has expired — log out, sign back in, then submit again. Your article text is preserved above.",
        );
        return;
      }

      let coverUrl = cover.url;
      if (mode === "template") {
        // Option B — generate the branded cover, then push it through the
        // same storage flow as a custom upload.
        const { generateTemplateCoverFile } = await import("@/lib/blogCoverTemplate");
        const { uploadSubmissionCover } = await import("@/lib/firebase/storage");
        setCover((current) => ({ ...current, error: "", progress: 0 }));
        const file = await generateTemplateCoverFile(title, firstTag);
        coverUrl = await uploadSubmissionCover(file, submissionKey, {
          normalize: false,
          onProgress: (ratio) => setCover((current) => ({ ...current, progress: ratio })),
        });
        setCover((current) => {
          if (current.previewUrl) URL.revokeObjectURL(current.previewUrl);
          return {
            ...current,
            url: coverUrl,
            previewUrl: "",
            progress: null,
            inline: coverUrl.startsWith("data:"),
          };
        });
      }

      setPhase("saving");
      const result = await submitBlogPost({
        id: submissionKey,
        title,
        excerpt,
        content,
        tags,
        author: user.name,
        email: user.email,
        phone,
        cover: coverUrl,
      });
      if (!result.ok) {
        setFormError(`${result.error || "Could not submit."} Your article is preserved — fix the issue and try again.`);
        return;
      }
      setSent(title);
      setFields({ title: "", excerpt: "", content: "", tags: "", phone: lastPhone ?? "" });
      setSubmissionKey(uid("sub"));
      removeCover();
    } catch (error) {
      const { firebaseErrorMessage } = await import("@/lib/firebase/errors");
      setFormError(`${firebaseErrorMessage(error)} Your article is preserved — try again.`);
    } finally {
      setPhase("idle");
      setCover((current) => (current.progress !== null ? { ...current, progress: null } : current));
    }
  }

  const coverHint =
    mode === "template"
      ? cover.progress !== null
        ? `Preparing your NovexaHub cover… ${Math.round(cover.progress * 100)}%`
        : cover.inline
          ? "Cover generated and attached as a compressed copy (live storage was unreachable)."
          : "This design updates live as you type and is uploaded as the cover when you submit."
      : cover.progress !== null
        ? `Uploading… ${Math.round(cover.progress * 100)}%`
        : cover.url
          ? cover.inline
            ? "Attached a compressed copy (live storage was unreachable)."
            : "Uploaded — this image will appear on the blog."
          : cover.error
            ? "Upload failed — retry, or pick another image."
            : "Landscape photo, at least 640×360 px · up to 20 MB (we resize it).";

  const submitLabel =
    phase === "cover"
      ? cover.progress !== null
        ? `Uploading cover… ${Math.round(cover.progress * 100)}%`
        : "Preparing cover…"
      : phase === "saving"
        ? "Submitting…"
        : "Submit for review";

  return (
    <Section className="max-w-3xl">
      <Badge>Community articles</Badge>
      <h1 className="display mt-4 text-4xl">Write for the NovexaHub journal</h1>
      <p className="mt-3 max-w-xl text-[#6d655d]">
        Share a practical article on websites, software, ecommerce, mobile apps or automation. Every article our team
        approves is published under <strong className="text-ink">your name</strong> — and earns
        <strong className="text-ink"> recieve amount for approved blogs</strong> (or the equivalent local amount at the applicable exchange rate).
      </p>

      {!ready ? (
        <div className="mt-16 flex flex-col items-center gap-4 text-center">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-black/10 border-t-[#a14b30]" />
          <p className="text-sm text-muted">Restoring your session…</p>
        </div>
      ) : !user ? (
        <div className="mt-8 rounded-3xl border border-black/10 bg-card p-6">
          <p className="text-sm text-[#6d655d]">
            <Link href="/login?next=/blogs/submit" className="font-semibold text-[#16110e]">Login</Link> or{" "}
            <Link href="/register" className="font-semibold text-[#16110e]">create an account</Link> to submit an
            article. It is published under your name once the studio approves it.
          </p>
        </div>
      ) : sent ? (
        <div className="glass mt-8 rounded-[2rem] p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100">
            <svg viewBox="0 0 20 20" className="h-6 w-6 text-emerald-700" fill="none" aria-hidden="true">
              <path d="M4 10.5 8.2 15 16 5.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <p className="mt-4 text-xs font-bold uppercase tracking-[0.18em] text-emerald-700">Submission received</p>
          <h2 className="display mx-auto mt-2 max-w-lg text-2xl leading-snug">
            “{sent}” is in the review queue.
          </h2>
          <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-[#6d655d]">
            The studio reviews every article before publishing. Approved articles go live on{" "}
            <Link href="/blogs" className="font-semibold text-[#a14b30] underline-offset-4 hover:underline">novexahub.live/blogs</Link>{" "}
            under your name — track its status anytime.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button href="/blogs/submissions">Track your submissions</Button>
            <Button type="button" variant="ghost" onClick={() => setSent("")}>Write another article</Button>
          </div>
        </div>
      ) : (
        <>
          <form onSubmit={submit} className="glass mt-8 space-y-4 rounded-[2rem] p-6">
            <Field label="Title">
              <input
                name="title"
                required
                minLength={10}
                className={inputClass}
                placeholder="e.g. How we reduced checkout drop-off for an online store"
                value={fields.title}
                onChange={patch("title")}
                disabled={busy}
              />
            </Field>
            <Field label="Short summary (shown on the blog list)">
              <textarea
                name="excerpt"
                required
                minLength={30}
                className={`${inputClass} min-h-20`}
                placeholder="1–2 sentences that make a reader want the full article."
                value={fields.excerpt}
                onChange={patch("excerpt")}
                disabled={busy}
              />
            </Field>
            <Field label="Article body (paragraphs separated by a blank line)">
              <textarea
                name="content"
                required
                minLength={200}
                className={`${inputClass} min-h-56`}
                placeholder="Write clearly, stay factual, and keep it practical — how-tos, checklists and real lessons work best."
                value={fields.content}
                onChange={patch("content")}
                disabled={busy}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && e.shiftKey) {
                    e.preventDefault();
                    const el = e.currentTarget;
                    const { selectionStart, selectionEnd, value } = el;
                    const insert = value.charAt(selectionStart - 1) === "\n" || selectionStart === 0 ? "- " : "\n- ";
                    const next = value.slice(0, selectionStart) + insert + value.slice(selectionEnd);
                    setFields((f) => ({ ...f, content: next }));
                    requestAnimationFrame(() => {
                      el.selectionStart = el.selectionEnd = selectionStart + insert.length;
                    });
                  }
                }}
              />
              <p className="mt-2 text-xs leading-5 text-muted">
                Formatting: <code className="rounded bg-black/[0.05] px-1"># Heading</code> large bold ·{" "}
                <code className="rounded bg-black/[0.05] px-1">## Heading</code> smaller bold ·{" "}
                <code className="rounded bg-black/[0.05] px-1">- item</code> bullet ·{" "}
                <code className="rounded bg-black/[0.05] px-1">**bold**</code> · Shift+Enter adds a bullet.
              </p>
            </Field>
            <Field label="Tags (comma separated)">
              <input
                name="tags"
                className={inputClass}
                placeholder="ecommerce, web development, startups"
                value={fields.tags}
                onChange={patch("tags")}
                disabled={busy}
              />
            </Field>
            <Field label="Mobile / WhatsApp number (required for reward payout)">
              <input
                name="phone"
                required
                className={inputClass}
                placeholder="+1 555 123 4567"
                inputMode="tel"
                value={fields.phone}
                onChange={patch("phone")}
                disabled={busy}
              />
            </Field>

            <Field label="Cover image (required — shown on the blog list)">
              <div role="radiogroup" aria-label="Cover image source" className="grid gap-3 sm:grid-cols-2">
                {(
                  [
                    {
                      key: "upload" as const,
                      title: "Upload your own",
                      desc: "JPG, PNG, WebP, GIF or AVIF · landscape · at least 640×360 px.",
                    },
                    {
                      key: "template" as const,
                      title: "NovexaHub template",
                      desc: "A branded editorial cover, generated from your title and category.",
                    },
                  ] as const
                ).map((option) => (
                  <button
                    key={option.key}
                    type="button"
                    role="radio"
                    aria-checked={mode === option.key}
                    disabled={busy}
                    onClick={() => setMode(option.key)}
                    className={`rounded-2xl border p-4 text-left transition disabled:opacity-60 ${
                      mode === option.key
                        ? "border-[#c45c3a]/60 bg-[#c45c3a]/[0.07] ring-1 ring-[#c45c3a]/40"
                        : "border-black/10 bg-white hover:border-black/25"
                    }`}
                  >
                    <span className="flex items-center gap-2.5 text-sm font-semibold text-[#16110e]">
                      <span
                        className={`flex h-4 w-4 items-center justify-center rounded-full border-2 ${
                          mode === option.key ? "border-[#a14b30]" : "border-black/30"
                        }`}
                      >
                        {mode === option.key ? <span className="h-1.5 w-1.5 rounded-full bg-[#a14b30]" /> : null}
                      </span>
                      {option.title}
                    </span>
                    <span className="mt-1.5 block text-xs leading-5 text-muted">{option.desc}</span>
                  </button>
                ))}
              </div>

              <input
                ref={fileInput}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  void onFile(file);
                }}
              />

              {mode === "upload" ? (
                <div className="mt-4">
                  {!cover.previewUrl && !cover.url ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => fileInput.current?.click()}
                      className="w-full rounded-2xl border border-dashed border-black/20 bg-white/60 px-4 py-7 text-sm font-semibold text-[#4a423c] transition hover:border-[#c45c3a]/50 disabled:opacity-60"
                    >
                      Choose a cover photo
                      <span className="mt-1 block text-xs font-normal text-muted">
                        Landscape, at least 640×360 px — we resize it for you.
                      </span>
                    </button>
                  ) : (
                    <div className="space-y-2">
                      <div className="relative aspect-[16/9] w-full overflow-hidden rounded-2xl border border-black/10 bg-[#e8e1d7]">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={cover.url || cover.previewUrl}
                          alt="Cover preview"
                          className="absolute inset-0 h-full w-full object-cover object-center"
                        />
                        {cover.progress !== null ? (
                          <div className="absolute inset-0 flex items-center justify-center bg-black/35 text-xs font-semibold text-white">
                            Uploading {Math.round(cover.progress * 100)}%
                          </div>
                        ) : null}
                      </div>
                      <div className="flex flex-wrap gap-4">
                        <button
                          type="button"
                          className="text-xs font-semibold text-[#a14b30] underline-offset-4 hover:underline disabled:opacity-60"
                          onClick={() => fileInput.current?.click()}
                          disabled={busy || cover.progress !== null}
                        >
                          Replace photo
                        </button>
                        {cover.error ? (
                          <button
                            type="button"
                            className="text-xs font-semibold text-[#a14b30] underline-offset-4 hover:underline disabled:opacity-60"
                            onClick={() => pendingFile.current && onFile(pendingFile.current)}
                            disabled={busy}
                          >
                            Retry upload
                          </button>
                        ) : null}
                        <button
                          type="button"
                          className="text-xs font-semibold text-rose-700 underline-offset-4 hover:underline disabled:opacity-60"
                          onClick={removeCover}
                          disabled={busy}
                        >
                          Remove photo
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="mt-4">
                  <div className="relative overflow-hidden rounded-2xl border border-black/10">
                    <TemplateCoverPreview
                      title={fields.title.trim() || "Your article title"}
                      category={firstTag}
                    />
                    {cover.progress !== null ? (
                      <div className="absolute inset-0 flex items-center justify-center bg-black/35 text-xs font-semibold text-white">
                        Preparing cover {Math.round(cover.progress * 100)}%
                      </div>
                    ) : null}
                  </div>
                  <p className="mt-2 text-xs text-muted">
                    Uses the same editorial style as the published journal covers. Prefer a custom photo? Pick{" "}
                    <button
                      type="button"
                      className="font-semibold text-[#a14b30] underline-offset-4 hover:underline"
                      onClick={() => setMode("upload")}
                      disabled={busy}
                    >
                      “Upload your own”
                    </button>{" "}
                    anytime.
                  </p>
                </div>
              )}

              <p className="mt-2 text-xs text-muted">{coverHint}</p>
              {cover.progress !== null ? (
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-black/10" aria-hidden="true">
                  <div
                    className="h-full rounded-full bg-[#a14b30] transition-[width]"
                    style={{ width: `${Math.round(cover.progress * 100)}%` }}
                  />
                </div>
              ) : null}
              {cover.error && mode === "upload" ? (
                <p className="mt-2 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{cover.error}</p>
              ) : null}
            </Field>

            {formError ? (
              <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700" role="alert">
                {formError}
              </p>
            ) : null}
            <Button type="submit" disabled={busy}>
              {submitLabel}
            </Button>
          </form>

          <p className="mt-6 text-sm text-[#6d655d]">
            <Link href="/blogs/submissions" className="font-semibold text-[#a14b30] underline-offset-4 hover:underline">View your submissions</Link> — track pending, approved and rejected articles.
          </p>
        </>
      )}
    </Section>
  );
}
