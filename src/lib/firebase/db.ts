import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getCountFromServer,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import type { QueryConstraint } from "firebase/firestore";
import type {
  BlogPost,
  BlogSubmission,
  ContactRequest,
  CustomizationRequest,
  FeedbackEntry,
  FeedbackStatus,
  Notice,
  Order,
  Project,
  Review,
} from "@/types";
import { splitCatalogDocs } from "@/lib/catalog";
import { getFirebaseDb } from "./client";

function sortByDate<T extends { createdAt?: string }>(items: T[]) {
  return [...items].sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
}

export function subscribeCollection<T extends { id: string }>(
  name: string,
  onData: (items: T[]) => void,
  map: (id: string, data: Record<string, unknown>) => T,
  opts?: { orderField?: string; pageSize?: number },
) {
  const db = getFirebaseDb();
  if (!db) return () => undefined;
  const constraints: QueryConstraint[] = [];
  if (opts?.orderField) constraints.push(orderBy(opts.orderField, "desc"));
  if (opts?.pageSize) constraints.push(limit(opts.pageSize));
  const ref = constraints.length ? query(collection(db, name), ...constraints) : collection(db, name);
  return onSnapshot(ref, (snap) => {
    if (snap.metadata.fromCache) return;
    onData(snap.docs.map((item) => map(item.id, item.data() as Record<string, unknown>)));
  });
}

/**
 * Projects and blog posts share the public `projects` collection. Keep one
 * snapshot listener and split the documents in memory so both catalogues update
 * together without opening two listeners against the same collection.
 */
export function subscribeCatalog(onData: (projects: Project[], posts: BlogPost[]) => void) {
  const db = getFirebaseDb();
  if (!db) return () => undefined;
  return onSnapshot(collection(db, "projects"), (snap) => {
    if (snap.metadata.fromCache) return;
    const docs = snap.docs.map((item) => ({
      id: item.id,
      data: item.data() as Record<string, unknown>,
    }));
    const { projects, posts } = splitCatalogDocs(docs);
    onData(projects, posts);
  });
}

export function subscribeReviews(onData: (items: Review[]) => void) {
  return subscribeCollection<Review>("reviews", (items) => onData(sortByDate(items)), (id, data) => ({
    ...(data as unknown as Review),
    id,
  }));
}

/** Live window for admin collections — older docs load on demand via fetchOlderDocs. */
export const ADMIN_PAGE_SIZE = 200;

export function subscribeNotices(onData: (items: Notice[]) => void) {
  return subscribeCollection<Notice>("notices", (items) => onData(sortByDate(items)), (id, data) => ({
    ...(data as unknown as Notice),
    id,
  }), { orderField: "createdAt", pageSize: ADMIN_PAGE_SIZE });
}

// Targeted one-recipient notices (e.g. blog review decisions) live in their
// own collection — broadcast `notices` stays readable by every signed-in user.
// Always email-scoped: admins don't need other users' alerts in their bell.
export function subscribeUserNotices(email: string | null, onData: (items: Notice[]) => void) {
  return subscribeOwned<Notice>("userNotices", email, false, onData, (id, data) => ({
    ...(data as unknown as Notice),
    id,
  }));
}

export function subscribeOwned<T extends { id: string; createdAt?: string }>(
  name: string,
  email: string | null,
  admin: boolean,
  onData: (items: T[]) => void,
  map: (id: string, data: Record<string, unknown>) => T,
  onError?: (error: unknown) => void,
) {
  const db = getFirebaseDb();
  if (!db || !email) {
    onData([]);
    return () => undefined;
  }
  // Email-scoped queries keep no orderBy — a where+orderBy pair on different
  // fields would need a composite index. User sets are small; sort client-side.
  const ref = admin
    ? query(collection(db, name), orderBy("createdAt", "desc"), limit(ADMIN_PAGE_SIZE))
    : query(collection(db, name), where("email", "==", email));
  return onSnapshot(
    ref,
    (snap) => {
      if (snap.metadata.fromCache) return;
      onData(sortByDate(snap.docs.map((item) => map(item.id, item.data() as Record<string, unknown>))));
    },
    (error) => onError?.(error),
  );
}

export function subscribeContacts(email: string | null, admin: boolean, onData: (items: ContactRequest[]) => void) {
  return subscribeOwned<ContactRequest>("contacts", email, admin, onData, (id, data) => ({
    ...(data as unknown as ContactRequest),
    id,
  }));
}

export function subscribeCustomizations(email: string | null, admin: boolean, onData: (items: CustomizationRequest[]) => void) {
  return subscribeOwned<CustomizationRequest>("customizations", email, admin, onData, (id, data) => ({
    ...(data as unknown as CustomizationRequest),
    id,
  }));
}

export function subscribeBlogSubmissions(
  email: string | null,
  admin: boolean,
  onData: (items: BlogSubmission[]) => void,
  onError?: (error: unknown) => void,
) {
  return subscribeOwned<BlogSubmission>("blogSubmissions", email, admin, onData, (id, data) => ({
    ...(data as unknown as BlogSubmission),
    id,
  }), onError);
}

export function subscribeOrders(email: string | null, admin: boolean, onData: (items: Order[]) => void) {
  return subscribeOwned<Order>("orders", email, admin, onData, (id, data) => ({
    ...(data as unknown as Order),
    id,
  }));
}

// Feedback is admin-only — guests and regular clients never read it back, so
// there is no email-scoped variant and the caller must only attach for admins.
export function subscribeFeedback(onData: (items: FeedbackEntry[]) => void) {
  return subscribeCollection<FeedbackEntry>("feedback", (items) => onData(sortByDate(items)), (id, data) => ({
    ...(data as unknown as FeedbackEntry),
    id,
  }), { orderField: "createdAt", pageSize: ADMIN_PAGE_SIZE });
}

/**
 * One-time read for admin pagination — fetches the page of docs older than the
 * live window's oldest `createdAt`. Same-field range+order needs no composite
 * index (`createdAt` is stored as an ISO string everywhere).
 */
export async function fetchOlderDocs<T extends { id: string; createdAt?: string }>(
  name: string,
  before: string | undefined,
  pageSize = ADMIN_PAGE_SIZE,
) {
  const db = getFirebaseDb();
  if (!db) return { items: [] as T[], done: true };
  const constraints: QueryConstraint[] = [orderBy("createdAt", "desc")];
  if (before) constraints.unshift(where("createdAt", "<", before));
  constraints.push(limit(pageSize));
  const snap = await getDocs(query(collection(db, name), ...constraints));
  return {
    items: snap.docs.map((item) => ({ ...(item.data() as unknown as T), id: item.id })),
    done: snap.size < pageSize,
  };
}

export interface AdminCounts {
  contacts: number;
  customizations: number;
  orders: number;
  notices: number;
  submissions: number;
  feedbackNew: number;
}

/** Aggregation reads (~1 doc-charge each) — exact counts without full-collection reads. */
export async function fetchAdminCounts(): Promise<AdminCounts | null> {
  const db = getFirebaseDb();
  if (!db) return null;
  const count = (name: string, ...constraints: QueryConstraint[]) =>
    getCountFromServer(
      constraints.length ? query(collection(db, name), ...constraints) : collection(db, name),
    ).then((snap) => snap.data().count);
  const [contacts, customizations, orders, notices, submissions, feedbackNew] = await Promise.all([
    count("contacts"),
    count("customizations"),
    count("orders"),
    count("notices"),
    count("blogSubmissions"),
    count("feedback", where("status", "==", "new")),
  ]);
  return { contacts, customizations, orders, notices, submissions, feedbackNew };
}

/** Exact totals per `status` value via aggregation reads — one count per status. */
export async function fetchStatusCounts<T extends string>(
  name: string,
  statuses: readonly T[],
): Promise<Record<T, number> | null> {
  const db = getFirebaseDb();
  if (!db) return null;
  const pairs = await Promise.all(
    statuses.map(async (status) => {
      const snap = await getCountFromServer(query(collection(db, name), where("status", "==", status)));
      return [status, snap.data().count] as const;
    }),
  );
  return Object.fromEntries(pairs) as Record<T, number>;
}

export async function patchFeedbackStatus(id: string, status: FeedbackStatus) {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firebase is not configured.");
  await updateDoc(doc(db, "feedback", id), { status, updatedAt: serverTimestamp() });
}

export async function deleteFeedbackEntry(id: string) {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firebase is not configured.");
  await deleteDoc(doc(db, "feedback", id));
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype;
}

function stripUndefined(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stripUndefined);
  if (isPlainObject(value)) {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      if (entry === undefined) continue;
      out[key] = stripUndefined(entry);
    }
    return out;
  }
  return value;
}

async function write(path: string, id: string, data: Record<string, unknown>) {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firebase is not configured.");
  const clean = stripUndefined({ ...data, updatedAt: serverTimestamp() }) as Record<string, unknown>;
  await setDoc(doc(db, path, id), clean, { merge: true });
}

export function saveProject(project: Project) {
  const payload = { ...project } as Record<string, unknown>;
  if (project.cover === "") {
    payload.cover = deleteField();
  } else if (!project.cover) {
    delete payload.cover;
  }
  if (project.gallery) {
    const cleaned = project.gallery.map((item) => item.trim()).filter(Boolean);
    if (cleaned.length) payload.gallery = cleaned;
    else payload.gallery = deleteField();
  } else {
    delete payload.gallery;
  }
  const now = new Date().toISOString();
  if (!project.createdAt) payload.createdAt = now;
  payload.publishedAt = project.publishedAt || now;
  return write("projects", project.id, payload);
}

export function savePost(post: BlogPost) {
  const payload = { ...post, _kind: "blog" } as Record<string, unknown>;
  if (post.cover === "") {
    payload.cover = deleteField();
  } else if (!post.cover) {
    delete payload.cover;
  }
  if (post.gallery) {
    const cleaned = post.gallery.map((item) => item.trim()).filter(Boolean);
    if (cleaned.length) payload.gallery = cleaned;
    else payload.gallery = deleteField();
  } else {
    delete payload.gallery;
  }
  // Firestore docs max ~1MB — keep local data-URL covers from blowing up the write.
  if (typeof payload.cover === "string" && payload.cover.startsWith("data:") && payload.cover.length > 700_000) {
    throw new Error("Image is too large to save. Use a smaller JPG/PNG (under ~1 MB) or re-upload after signing in again.");
  }
  const now = new Date().toISOString();
  if (!post.createdAt) payload.createdAt = now;
  payload.publishedAt = post.publishedAt || now;
  payload.updatedAt = now;
  // Public-readable path (same rules as portfolio projects).
  return write("projects", `blog_${post.id}`, payload);
}

export async function deleteProjectRemote(id: string) {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firebase is not configured.");
  await setDoc(
    doc(db, "projects", id),
    { id, deleted: true, status: "archived", updatedAt: serverTimestamp() },
    { merge: true },
  );
}

export async function deletePostRemote(id: string) {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firebase is not configured.");
  await setDoc(
    doc(db, "projects", `blog_${id}`),
    { id, _kind: "blog", deleted: true, status: "archived", updatedAt: serverTimestamp() },
    { merge: true },
  );
}

export function saveReview(review: Review) {
  return write("reviews", review.id, { ...review });
}

export function saveNotice(notice: Notice) {
  return write("notices", notice.id, { ...notice });
}

export function saveUserNotice(notice: Notice) {
  return write("userNotices", notice.id, { ...notice });
}

export function saveContact(item: ContactRequest) {
  return write("contacts", item.id, { ...item });
}

export function saveCustomization(item: CustomizationRequest) {
  return write("customizations", item.id, { ...item });
}

export function saveBlogSubmission(item: BlogSubmission) {
  const payload = { ...item } as Record<string, unknown>;
  // Optional fields the contributor cleared (e.g. resubmit wiping rejectReason)
  // must actually disappear — merge would otherwise keep the stale value.
  for (const key of ["cover", "phone", "rejectReason", "resubmitNote", "publishedSlug", "decisionEmailSentAt"]) {
    if (payload[key] === undefined) payload[key] = deleteField();
  }
  // Firestore docs max ~1MB — an inline-fallback cover plus a long article can
  // tip over. Fail loudly instead of writing a doc that silently never lands.
  if (typeof payload.cover === "string" && payload.cover.startsWith("data:") && payload.cover.length > 900_000) {
    throw new Error(
      "The attached cover image is too large to save. Pick a smaller photo or retry the upload on a better connection.",
    );
  }
  return write("blogSubmissions", item.id, payload);
}

export function saveOrder(item: Order) {
  return write("orders", item.id, { ...item });
}

export async function patchProjectStatus(project: Project, status: Project["status"]) {
  return saveProject({ ...project, status });
}

export async function patchPostStatus(post: BlogPost, status: BlogPost["status"]) {
  return savePost({ ...post, status });
}

export async function patchOrderStatus(id: string, status: Order["status"]) {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firebase is not configured.");
  await updateDoc(doc(db, "orders", id), { status, updatedAt: serverTimestamp() });
}

export async function toggleFavouriteRemote(uid: string, projectId: string, on: boolean) {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firebase is not configured.");
  await updateDoc(doc(db, "users", uid), {
    favourites: on ? arrayUnion(projectId) : arrayRemove(projectId),
  });
}

export async function markNoticeReadRemote(uid: string, ids: string[]) {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firebase is not configured.");
  await updateDoc(doc(db, "users", uid), { readNoticeIds: arrayUnion(...ids) });
}

export async function removeDoc(path: string, id: string) {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firebase is not configured.");
  await deleteDoc(doc(db, path, id));
}
