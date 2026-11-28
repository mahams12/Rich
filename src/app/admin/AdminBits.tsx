"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useApp } from "@/components/providers/AppProvider";
import { Badge, Button, Section } from "@/components/ui/Button";
import { isPrimaryAdminEmail } from "@/lib/firebase/config";
import { ADMIN_PAGE_SIZE, fetchAdminCounts, fetchOlderDocs, type AdminCounts } from "@/lib/firebase/db";

/**
 * Live admin subscriptions only stream the newest ADMIN_PAGE_SIZE docs. This
 * hook appends older pages on demand (one-time reads) so admin lists stay
 * complete without unbounded listeners.
 */
export function useOlderItems<T extends { id: string; createdAt?: string }>(name: string, liveItems: T[]) {
  const [older, setOlder] = useState<T[]>([]);
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);
  const items = useMemo(() => {
    const seen = new Set(liveItems.map((item) => item.id));
    return [...liveItems, ...older.filter((item) => !seen.has(item.id))];
  }, [liveItems, older]);
  const loadMore = useCallback(async () => {
    if (loading || done) return;
    setLoading(true);
    try {
      const page = await fetchOlderDocs<T>(name, items[items.length - 1]?.createdAt, ADMIN_PAGE_SIZE);
      setOlder((current) => [...current, ...page.items]);
      if (page.done) setDone(true);
    } finally {
      setLoading(false);
    }
  }, [name, done, items, loading]);
  const hasMore = !done && liveItems.length >= ADMIN_PAGE_SIZE;
  return { items, hasMore, loading, loadMore };
}

export function LoadOlderButton({ hasMore, loading, onClick }: { hasMore: boolean; loading: boolean; onClick: () => void }) {
  if (!hasMore) return null;
  return (
    <button
      type="button"
      disabled={loading}
      onClick={onClick}
      className="mt-3 rounded-full border border-black/15 px-4 py-2 text-xs font-semibold transition hover:bg-black/[0.04] disabled:cursor-wait disabled:opacity-50"
    >
      {loading ? "Loading…" : "Load older entries"}
    </button>
  );
}

export function AdminGate({ children }: { children: React.ReactNode }) {
  const { user, ready } = useApp();
  const isAdmin = Boolean(user?.role === "admin" && user.email && isPrimaryAdminEmail(user.email));

  // Cached session → show admin UI immediately while Firebase confirms.
  if (!ready && isAdmin) return <>{children}</>;

  if (!ready) {
    return (
      <Section>
        <p className="text-sm text-muted">Restoring your session…</p>
      </Section>
    );
  }

  if (!isAdmin) {
    return (
      <Section>
        <h1 className="display text-4xl">Admin</h1>
        <p className="mt-3 text-muted">Studio access only. Sign in with your admin credentials.</p>
        <Button href="/login?next=/admin" className="mt-6">Admin login</Button>
      </Section>
    );
  }

  return <>{children}</>;
}

export function AdminNav() {
  const links = [
    ["/admin", "Overview"],
    ["/admin/projects", "Projects"],
    ["/admin/blog", "Blog"],
    ["/admin/submissions", "Submissions"],
    ["/admin/feedback", "Feedback"],
    ["/admin/analytics", "Analytics"],
    ["/admin/notifications", "Notifications"],
    ["/admin/requests", "Requests"],
  ];
  return (
    <div className="mb-8 flex flex-wrap gap-2">
      {links.map(([href, label]) => (
        <Link key={href} href={href} className="rounded-full border border-black/10 px-4 py-2 text-sm hover:bg-black/[0.04]">
          {label}
        </Link>
      ))}
    </div>
  );
}

export function AdminHome() {
  const { projects, posts, contacts, customizations, favourites, notices, feedback, user, ready } = useApp();
  const published = projects.filter((item) => item.status === "published").length;
  const publishedPosts = posts.filter((item) => item.status === "published").length;

  // Exact totals via aggregation reads — the live collections are capped at
  // ADMIN_PAGE_SIZE, so ctx lengths would undercount larger collections.
  const [counts, setCounts] = useState<AdminCounts | null>(null);
  const isAdmin = ready && user?.role === "admin";
  useEffect(() => {
    if (!isAdmin) return;
    let cancelled = false;
    fetchAdminCounts()
      .then((next) => { if (!cancelled) setCounts(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, [isAdmin]);

  const cards = [
    ["Published projects", published],
    ["Published posts", publishedPosts],
    ["Contact requests", counts ? counts.contacts : contacts.length],
    ["Customizations", counts ? counts.customizations : customizations.length],
    ["Favourites saved", favourites.length],
    ["Notifications sent", counts ? counts.notices : notices.length],
    ["New feedback", counts ? counts.feedbackNew : feedback.filter((item) => item.status === "new").length],
  ];

  return (
    <Section>
      <AdminGate>
        <Badge>Admin</Badge>
        <h1 className="display mt-3 text-4xl">Marketplace control</h1>
        <p className="mt-2 text-muted">Listings, blog, requests and enquiries. Clients purchase through WhatsApp or email.</p>
        <div className="mt-8">
          <AdminNav />
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {cards.map(([label, value]) => (
            <article key={String(label)} className="glass rounded-3xl p-5">
              <p className="text-xs uppercase tracking-[0.16em] text-muted">{label}</p>
              <p className="display mt-2 text-3xl">{value}</p>
            </article>
          ))}
        </div>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button href="/admin/notifications">Push a notification</Button>
          <Button href="/admin/projects" variant="ghost">Manage projects</Button>
          <Button href="/admin/blog" variant="ghost">Manage blog</Button>
        </div>
      </AdminGate>
    </Section>
  );
}
