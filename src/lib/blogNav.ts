"use client";

import type { BlogSource } from "./blogAnalytics";

// sessionStorage-only navigation markers. Kept Firebase-free so eager layout
// components (MetaPixel) can use them without pulling the Firestore SDK into
// the initial bundle.
const KEY = "novexahub-blog-navigation";
const LAST_PATH_KEY = "novexahub-blog-last-path";

export function rememberBlogNavigation(slug: string) {
  if (typeof window === "undefined") return;
  sessionStorage.setItem(KEY, JSON.stringify({ slug, path: window.location.pathname, time: Date.now() }));
}

/** Rolling last internal path — lets sourceFor classify long-session SPA visits
 *  after the 30s click marker has expired (document.referrer stays stale). */
export function noteInternalPageview(path: string) {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(LAST_PATH_KEY, path);
  } catch { /* private mode */ }
}

export function sourceFor(slug: string): BlogSource {
  try {
    const raw = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
    if (raw) {
      const nav = JSON.parse(raw) as { slug: string; path: string; time: number };
      if (nav.slug === slug && Date.now() - nav.time < 30000) return nav.path === "/blogs" ? "blog_listing" : "internal";
    }
    const lastPath = sessionStorage.getItem(LAST_PATH_KEY);
    if (lastPath) return lastPath === "/blogs" ? "blog_listing" : "internal";
    if (!document.referrer) return "direct";
    const ref = new URL(document.referrer);
    if (ref.origin !== location.origin) return "external";
    return ref.pathname === "/blogs" ? "blog_listing" : "internal";
  } catch { return "direct"; }
}
