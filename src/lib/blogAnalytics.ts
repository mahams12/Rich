"use client";
import { addDoc, collection, getDocs, limit, orderBy, query, serverTimestamp, where, Timestamp } from "firebase/firestore";
import { getFirebaseDb } from "@/lib/firebase/client";
import { sourceFor } from "./blogNav";
export type BlogSource = "blog_listing" | "internal" | "external" | "direct";
export interface BlogVisit { slug: string; source: BlogSource; at?: unknown }
export async function recordBlogVisit(slug: string) {
  const db = getFirebaseDb();
  if (!db || !/^[a-z0-9-]{1,160}$/.test(slug)) return;
  const key = "novexahub-blog-view:" + slug;
  if (Date.now() - Number(sessionStorage.getItem(key) || 0) < 2500) return;
  sessionStorage.setItem(key, String(Date.now()));
  await addDoc(collection(db, "blogVisits"), { slug, source: sourceFor(slug), at: serverTimestamp() });
}

// One-time bounded read for the admin dashboard — a live unbounded listener was
// reading the whole (ever-growing) collection on every mount. `at` is a
// serverTimestamp, so the range+order pair stays on one field (no composite index).
export async function fetchBlogVisits(days = 90, cap = 2000): Promise<BlogVisit[]> {
  const db = getFirebaseDb();
  if (!db) return [];
  const since = Timestamp.fromDate(new Date(Date.now() - days * 86400000));
  const snap = await getDocs(
    query(collection(db, "blogVisits"), where("at", ">=", since), orderBy("at", "desc"), limit(cap)),
  );
  return snap.docs.map((item) => item.data() as BlogVisit);
}
