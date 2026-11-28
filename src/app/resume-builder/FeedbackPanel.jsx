"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { getFirebaseAuth } from "@/lib/firebase/client";
import { readSessionUser } from "@/lib/liveStore";

const inputCls =
  "w-full rounded-xl border border-black/10 bg-white px-3.5 py-2.5 text-sm text-ink outline-none transition placeholder:text-neutral-400 focus:border-[#c45c3a]/60 focus:ring-2 focus:ring-[#c45c3a]/15";
const btnPrimary =
  "inline-flex items-center justify-center gap-2 rounded-full bg-[#16110e] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#2a221c] pressable";
const btnGhost =
  "inline-flex items-center justify-center gap-2 rounded-full border border-black/15 bg-white px-4 py-2.5 text-sm font-semibold text-ink transition hover:border-[#c45c3a]/50 hover:text-[#a14b30] pressable";

const SUBMITTED_KEY = "nx_feedback_submitted";
const IMPORT_LEVELS = [
  { id: "excellent", label: "Excellent" },
  { id: "good", label: "Good" },
  { id: "average", label: "Average" },
  { id: "poor", label: "Poor" },
];

function visitorId() {
  let v = localStorage.getItem("nx_vid");
  if (!v) { v = crypto.randomUUID(); localStorage.setItem("nx_vid", v); }
  return v;
}

async function authToken() {
  try {
    const auth = getFirebaseAuth();
    const user = auth?.currentUser;
    if (!user) return "";
    return await user.getIdToken();
  } catch {
    return "";
  }
}

export default function FeedbackPanel({ onDone }) {
  const [session, setSession] = useState(null);
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [importExperience, setImportExperience] = useState("");
  const [workedWell, setWorkedWell] = useState("");
  const [problems, setProblems] = useState("");
  const [suggestions, setSuggestions] = useState("");
  const [recommend, setRecommend] = useState("");
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState(""); // honeypot — invisible to humans
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const openedAt = useRef(Date.now());
  const submittedRef = useRef(false);

  useEffect(() => {
    const cached = readSessionUser();
    if (cached) {
      setSession(cached);
      setEmail((current) => current || cached.email || "");
    }
    if (localStorage.getItem(SUBMITTED_KEY)) setDone(true);
  }, []);

  const ready = rating >= 1 && importExperience !== "";

  const submit = async (event) => {
    event.preventDefault();
    if (busy || submittedRef.current) return;
    if (!ready) { setError("Pick an overall star rating and an experience rating — those two are required."); return; }
    setBusy(true);
    setError("");
    submittedRef.current = true;
    try {
      const idToken = await authToken();
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rating: rating || undefined,
          importExperience: importExperience || undefined,
          workedWell: workedWell || undefined,
          problems: problems || undefined,
          suggestions: suggestions || undefined,
          recommend: recommend || undefined,
          email: email || undefined,
          vid: visitorId(),
          elapsedMs: Date.now() - openedAt.current,
          website,
          ...(idToken ? { idToken } : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        if (data.reason === "duplicate") {
          localStorage.setItem(SUBMITTED_KEY, "1");
          setDone(true);
          onDone?.();
          return;
        }
        submittedRef.current = false;
        setError(data.reason === "rate_limited"
          ? "You have sent feedback recently — please wait a little before sending more."
          : "Could not send feedback right now. Please try again in a moment.");
        return;
      }
      localStorage.setItem(SUBMITTED_KEY, "1");
      setDone(true);
      onDone?.();
    } catch {
      submittedRef.current = false;
      setError("Could not send feedback right now. Please try again in a moment.");
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center">
        <Icon name="check" className="mx-auto h-6 w-6 text-emerald-600" />
        <p className="mt-2 text-sm font-bold text-emerald-900">Thank you — feedback received.</p>
        <p className="mt-1 text-xs text-emerald-800/70">Your input goes straight to the NovexaHub team and shapes what we build next.</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <div className="rounded-xl border border-black/[0.08] bg-[#faf7f3] px-4 py-3">
        <p className="flex items-center gap-2 text-xs font-bold text-[#4a423c]"><Icon name="shield" className="h-4 w-4 text-[#a14b30]" /> Private by design</p>
        <p className="mt-1 text-xs leading-relaxed text-[#6d655d]">
          Feedback helps us improve Resume Studio. Only your answers below are sent — your resume content and files never leave this device.
        </p>
      </div>

      {/* Honeypot — hidden from humans, bots fill it */}
      <input type="text" name="website" value={website} onChange={(e) => setWebsite(e.target.value)}
        tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />

      <div>
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#6d655d]">Overall experience <span className="text-[#c45c3a]">*</span></p>
        <div className="mt-2 flex gap-1" role="radiogroup" aria-label="Rate your experience 1 to 5">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={rating === n}
              aria-label={`${n} star${n > 1 ? "s" : ""}`}
              onMouseEnter={() => setHover(n)}
              onMouseLeave={() => setHover(0)}
              onClick={() => setRating(rating === n ? 0 : n)}
              className="p-1 text-2xl leading-none transition hover:scale-110"
            >
              <span className={(hover || rating) >= n ? "text-[#c45c3a]" : "text-black/15"}>★</span>
            </button>
          ))}
        </div>
      </div>

      <div>
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#6d655d]">Resume import &amp; export experience <span className="text-[#c45c3a]">*</span></p>
        <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label="How was the import experience">
          {IMPORT_LEVELS.map((level) => (
            <button
              key={level.id}
              type="button"
              aria-pressed={importExperience === level.id}
              onClick={() => setImportExperience(importExperience === level.id ? "" : level.id)}
              className={
                "rounded-full border px-3.5 py-1.5 text-xs font-semibold transition " +
                (importExperience === level.id
                  ? "border-[#16110e] bg-[#16110e] text-white"
                  : "border-black/15 bg-white text-[#4a423c] hover:border-[#c45c3a]/50")
              }
            >
              {level.label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label htmlFor="fb-worked" className="text-xs font-bold uppercase tracking-[0.14em] text-[#6d655d]">What worked well?</label>
        <textarea id="fb-worked" value={workedWell} onChange={(e) => setWorkedWell(e.target.value)} rows={2} maxLength={2000}
          placeholder="Import accuracy, templates, editing, export…" className={inputCls + " mt-2 resize-y"} />
      </div>

      <div>
        <label htmlFor="fb-problems" className="text-xs font-bold uppercase tracking-[0.14em] text-[#6d655d]">What problems did you face?</label>
        <textarea id="fb-problems" value={problems} onChange={(e) => setProblems(e.target.value)} rows={2} maxLength={2000}
          placeholder="Anything broken, missing, slow or confusing" className={inputCls + " mt-2 resize-y"} />
      </div>

      <div>
        <label htmlFor="fb-suggestions" className="text-xs font-bold uppercase tracking-[0.14em] text-[#6d655d]">Suggestions or feature requests</label>
        <textarea id="fb-suggestions" value={suggestions} onChange={(e) => setSuggestions(e.target.value)} rows={2} maxLength={2000}
          placeholder="What would make this better for you?" className={inputCls + " mt-2 resize-y"} />
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#6d655d]">Would you recommend this tool?</p>
          <div className="mt-2 flex gap-2">
            {["yes", "no"].map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={recommend === value}
                onClick={() => setRecommend(recommend === value ? "" : value)}
                className={
                  "rounded-full border px-4 py-1.5 text-xs font-semibold capitalize transition " +
                  (recommend === value
                    ? "border-[#16110e] bg-[#16110e] text-white"
                    : "border-black/15 bg-white text-[#4a423c] hover:border-[#c45c3a]/50")
                }
              >
                {value === "yes" ? "Yes" : "No"}
              </button>
            ))}
          </div>
        </div>
        <div className="min-w-56 flex-1">
          <label htmlFor="fb-email" className="text-xs font-bold uppercase tracking-[0.14em] text-[#6d655d]">
            Email <span className="font-medium normal-case tracking-normal">(optional)</span>
          </label>
          <input id="fb-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={320}
            placeholder="Only if you'd like a reply" className={inputCls + " mt-2"} />
        </div>
      </div>

      {error ? <p className="rounded-xl bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700">{error}</p> : null}

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={busy || !ready} title={!ready ? "Star rating and experience rating are required" : undefined} className={btnPrimary + (busy || !ready ? " cursor-not-allowed opacity-60" : "")}>
          {busy ? "Sending…" : "Send feedback"}
        </button>
        {!ready ? <p className="text-[11px] font-semibold text-[#a14b30]">Star rating + experience rating required</p> : null}
        {session ? (
          <p className="text-[11px] text-[#6d655d]">Sending as <span className="font-semibold">{session.email}</span></p>
        ) : (
          <p className="text-[11px] text-[#6d655d]">Sending as guest</p>
        )}
      </div>
    </form>
  );
}
