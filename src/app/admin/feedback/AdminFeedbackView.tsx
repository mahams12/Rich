"use client";

import { useEffect, useState } from "react";
import { useApp } from "@/components/providers/AppProvider";
import { Section } from "@/components/ui/Button";
import { AdminGate, AdminNav, LoadOlderButton, useOlderItems } from "../AdminBits";
import { fetchStatusCounts } from "@/lib/firebase/db";
import { formatDate } from "@/lib/format";
import type { FeedbackStatus } from "@/types";

const TABS: { key: FeedbackStatus; label: string; hint: string }[] = [
  { key: "new", label: "New", hint: "Needs review" },
  { key: "reviewed", label: "Reviewed", hint: "Read by admin" },
  { key: "actioned", label: "Actioned", hint: "Change applied" },
  { key: "archived", label: "Archived", hint: "Closed" },
];

const STATUS_CLASS: Record<string, string> = {
  new: "bg-amber-100 text-amber-800",
  reviewed: "bg-sky-100 text-sky-800",
  actioned: "bg-emerald-100 text-emerald-800",
  archived: "bg-black/[0.08] text-[#4a423c]",
};

const EXPERIENCE_LABEL: Record<string, string> = {
  excellent: "Excellent",
  good: "Good",
  average: "Average",
  poor: "Poor",
};

function Stars({ rating }: { rating?: number }) {
  if (!rating) return <span className="text-xs text-muted">No rating</span>;
  return (
    <span className="text-sm tracking-widest text-[#c45c3a]" aria-label={`${rating} of 5 stars`}>
      {"★".repeat(rating)}
      <span className="text-black/15">{"★".repeat(5 - rating)}</span>
    </span>
  );
}

function Answer({ label, value }: { label: string; value?: string }) {
  if (!value) return null;
  return (
    <div className="mt-2">
      <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted">{label}</p>
      <p className="mt-0.5 whitespace-pre-line text-sm text-[#4a423c]">{value}</p>
    </div>
  );
}

export function AdminFeedbackView() {
  const { feedback, setFeedbackStatus, deleteFeedback, user, ready } = useApp();
  const [active, setActive] = useState<FeedbackStatus>("new");
  const [expanded, setExpanded] = useState<string | null>(null);
  const page = useOlderItems("feedback", feedback);

  const [serverCounts, setServerCounts] = useState<Record<FeedbackStatus, number> | null>(null);
  const isAdmin = ready && user?.role === "admin";
  useEffect(() => {
    if (!isAdmin) return;
    let cancelled = false;
    fetchStatusCounts("feedback", ["new", "reviewed", "actioned", "archived"] as const)
      .then((next) => { if (!cancelled) setServerCounts(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, [isAdmin]);

  const counts = serverCounts ?? {
    new: feedback.filter((i) => i.status === "new").length,
    reviewed: feedback.filter((i) => i.status === "reviewed").length,
    actioned: feedback.filter((i) => i.status === "actioned").length,
    archived: feedback.filter((i) => i.status === "archived").length,
  };
  const items = page.items.filter((i) => i.status === active);

  return (
    <Section className="max-w-5xl">
      <AdminGate>
        <AdminNav />
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#a14b30]">Admin · Feedback</p>
            <h1 className="display mt-3 text-4xl">Resume Studio feedback</h1>
            <p className="mt-1 text-sm text-muted">
              Real user submissions from the Resume Builder. Authenticated entries are verified against Firebase accounts.
            </p>
          </div>
        </div>

        <div className="mt-8 grid gap-8 lg:grid-cols-[220px_1fr]">
          <nav className="flex gap-2 overflow-x-auto lg:flex-col lg:gap-1.5">
            {TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActive(tab.key)}
                className={`flex min-w-36 items-center justify-between rounded-2xl px-4 py-3 text-left text-sm transition lg:min-w-0 ${
                  active === tab.key ? "bg-[#16110e] font-semibold text-white" : "bg-card text-[#4a423c] hover:bg-black/[0.04]"
                }`}
              >
                <span>
                  <span className="block font-semibold">{tab.label}</span>
                  <span className={`block text-[11px] ${active === tab.key ? "text-white/60" : "text-muted"}`}>{tab.hint}</span>
                </span>
                <span className={`ml-3 rounded-full px-2 py-0.5 text-[11px] font-bold ${active === tab.key ? "bg-white/15" : "bg-black/[0.06]"}`}>
                  {counts[tab.key]}
                </span>
              </button>
            ))}
          </nav>

          <div className="min-w-0">
            {!items.length ? (
              <div className="rounded-3xl border border-dashed border-black/15 bg-card p-10 text-center">
                <p className="text-sm font-semibold text-[#4a423c]">No {active} feedback</p>
                <p className="mt-1 text-xs text-muted">The queue is clear.</p>
              </div>
            ) : (
              <div className="divide-y divide-black/5 rounded-3xl border border-black/10 bg-white">
                {items.map((item) => (
                  <article key={item.id} className="px-4 py-3 sm:px-5">
                    <button
                      type="button"
                      onClick={() => setExpanded(expanded === item.id ? null : item.id)}
                      className="flex w-full items-center gap-3 text-left"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-[#16110e]">
                          <Stars rating={item.rating} />
                          {item.importExperience ? (
                            <span className="rounded-full bg-black/[0.05] px-2 py-0.5 text-[11px] font-semibold text-[#4a423c]">
                              Import: {EXPERIENCE_LABEL[item.importExperience] || item.importExperience}
                            </span>
                          ) : null}
                          {item.recommend ? (
                            <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${item.recommend === "yes" ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-700"}`}>
                              {item.recommend === "yes" ? "Recommends" : "Would not recommend"}
                            </span>
                          ) : null}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-muted">
                          <span className={`mr-1.5 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                            item.userType === "authenticated" ? "bg-emerald-100 text-emerald-800" : "bg-black/[0.06] text-[#4a423c]"
                          }`}>
                            {item.userType === "authenticated" ? "Verified user" : "Guest"}
                          </span>
                          {item.email || item.accountEmail ? ` · ${item.email || item.accountEmail}` : ""}
                          {` · ${formatDate(item.createdAt)}`}
                          {item.country ? ` · ${item.country}` : ""}
                        </p>
                      </div>
                      <span className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-widest ${STATUS_CLASS[item.status]}`}>
                        {item.status}
                      </span>
                      <span className={`text-[#a14b30] transition ${expanded === item.id ? "rotate-180" : ""}`}>▾</span>
                    </button>
                    {expanded === item.id ? (
                      <div className="mt-3 border-t border-black/5 pt-3">
                        <Answer label="What worked well" value={item.workedWell} />
                        <Answer label="Problems faced" value={item.problems} />
                        <Answer label="Suggestions / feature requests" value={item.suggestions} />
                        {!item.workedWell && !item.problems && !item.suggestions ? (
                          <p className="text-xs text-muted">Rating only — no written feedback.</p>
                        ) : null}
                        <div className="mt-3 flex flex-wrap gap-4">
                          {item.status === "new" ? (
                            <button
                              type="button"
                              className="text-xs font-semibold text-[#a14b30] underline-offset-4 hover:underline"
                              onClick={() => setFeedbackStatus(item.id, "reviewed")}
                            >
                              Mark reviewed
                            </button>
                          ) : null}
                          {item.status === "reviewed" ? (
                            <button
                              type="button"
                              className="text-xs font-semibold text-emerald-700 underline-offset-4 hover:underline"
                              onClick={() => setFeedbackStatus(item.id, "actioned")}
                            >
                              Mark actioned
                            </button>
                          ) : null}
                          {item.status !== "archived" ? (
                            <button
                              type="button"
                              className="text-xs font-semibold text-[#4a423c] underline-offset-4 hover:underline"
                              onClick={() => setFeedbackStatus(item.id, "archived")}
                            >
                              Archive
                            </button>
                          ) : null}
                          <button
                            type="button"
                            className="text-xs font-semibold text-rose-700 underline-offset-4 hover:underline"
                            onClick={() => { if (window.confirm("Delete this feedback permanently?")) deleteFeedback(item.id); }}
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    ) : null}
                  </article>
                ))}
              </div>
            )}
            <LoadOlderButton hasMore={page.hasMore} loading={page.loading} onClick={page.loadMore} />
          </div>
        </div>
      </AdminGate>
    </Section>
  );
}
