import { cache } from "react";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { firebaseProjectId } from "./config";
import { isBlogRemoteDoc, splitCatalogDocs } from "@/lib/catalog";

/**
 * Server-side catalog fetch over the Firestore REST API. The `projects`
 * collection is publicly readable (firestore.rules: allow read: if true), so
 * no auth is required. Used to render blog/portfolio content in the initial
 * HTML instead of waiting for the client-side snapshot listener.
 *
 * Two access paths:
 * - fetchCatalogServer(): masked listing read — every field the cards, sorting
 *   and doc-splitting need, but not heavy detail-only bodies (`content`,
 *   `features`, `technologies`, seo fields, customization metadata). Measured
 *   at ~65KB vs ~275KB for the unmasked collection.
 * - fetchCatalogDocServer(docId): single full document for detail pages.
 *
 * Both are edge-cached via caches.default with TTL + stale-while-revalidate:
 * hits return in ~10ms, stale entries refresh in the background via
 * ctx.waitUntil so Firestore cost almost never lands in TTFB.
 */

const COLLECTION_URL = `https://firestore.googleapis.com/v1/projects/${firebaseProjectId}/databases/(default)/documents/projects`;

// Every field currently present in the live collection minus the heavy
// detail-only ones. Listing cards, sort and blog/project splitting only
// read the fields listed here; detail pages hydrate the rest via
// fetchCatalogDocServer.
const LISTING_FIELDS = [
  "_kind",
  "author",
  "category",
  "cover",
  "createdAt",
  "currency",
  "customizable",
  "deleted",
  "deliveryDays",
  "description",
  "excerpt",
  "featured",
  "gallery",
  "id",
  "price",
  "publishedAt",
  "rating",
  "slug",
  "status",
  "subcategory",
  "tagline",
  "tags",
  "title",
  "trending",
  "updatedAt",
  "visual",
];
const LISTING_MASK = LISTING_FIELDS.map((field) => `mask.fieldPaths=${field}`).join("&");

type RestValue = Record<string, unknown> & {
  nullValue?: unknown;
  booleanValue?: boolean;
  integerValue?: string;
  doubleValue?: number;
  stringValue?: string;
  timestampValue?: string;
  referenceValue?: string;
  arrayValue?: { values?: RestValue[] };
  mapValue?: { fields?: Record<string, RestValue> };
};

function decodeValue(value: RestValue): unknown {
  if ("nullValue" in value) return null;
  if ("booleanValue" in value) return value.booleanValue;
  if ("integerValue" in value) return Number(value.integerValue);
  if ("doubleValue" in value) return value.doubleValue;
  if ("stringValue" in value) return value.stringValue;
  // Keep timestamps as ISO strings — views expect string dates, and these are
  // more useful than the Timestamp objects the client SDK produces.
  if ("timestampValue" in value) return value.timestampValue;
  if ("referenceValue" in value) return value.referenceValue;
  if ("arrayValue" in value) return (value.arrayValue?.values ?? []).map(decodeValue);
  if ("mapValue" in value) return decodeFields(value.mapValue?.fields ?? {});
  return null;
}

function decodeFields(fields: Record<string, RestValue>) {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(fields)) {
    out[key] = decodeValue(value);
  }
  return out;
}

export type Catalog = ReturnType<typeof splitCatalogDocs> & {
  /** post.id -> Firestore document id — lets detail pages fetch one doc. */
  postDocIds: Record<string, string>;
  /** Ids of remote (Firestore-backed) projects; excludes bundled seed extras. */
  remoteProjectIds: string[];
};

const CACHE_PREFIX = "https://cache.internal/catalog-v2";
const CACHE_TTL_MS = 90_000;
const CACHE_STALE_MS = 600_000;

function edgeCache() {
  return typeof caches !== "undefined"
    ? (caches as unknown as { default: Cache }).default
    : undefined;
}

// Minimal structural type — the workerd ExecutionContext isn't in the TS lib.
type CfContext = { waitUntil?: (promise: Promise<unknown>) => void } | undefined;

async function workerCtx(): Promise<CfContext> {
  try {
    const { ctx } = await getCloudflareContext();
    return ctx as CfContext;
  } catch {
    return undefined;
  }
}

const inflight = new Map<string, Promise<unknown>>();

function revalidate<T>(cacheKey: string, fetcher: () => Promise<T | null>): Promise<T | null> {
  const existing = inflight.get(cacheKey);
  if (existing) return existing as Promise<T | null>;
  const job = (async () => {
    try {
      const data = await fetcher();
      const store = edgeCache();
      if (data && store) {
        const body = JSON.stringify({ t: Date.now(), data });
        await store
          .put(cacheKey, new Response(body, { headers: { "content-type": "application/json" } }))
          .catch(() => undefined);
      }
      return data;
    } finally {
      inflight.delete(cacheKey);
    }
  })();
  inflight.set(cacheKey, job as Promise<unknown>);
  return job;
}

async function cachedJson<T>(
  key: string,
  fetcher: () => Promise<T | null>,
  ctx: CfContext | undefined,
): Promise<T | null> {
  const store = edgeCache();
  const cacheKey = `${CACHE_PREFIX}/${key}`;
  if (store) {
    try {
      const hit = await store.match(cacheKey);
      if (hit) {
        const { t, data } = (await hit.json()) as { t: number; data: T };
        const age = Date.now() - t;
        if (age < CACHE_TTL_MS) return data;
        if (age < CACHE_STALE_MS && ctx?.waitUntil) {
          // Stale-while-revalidate: serve now, refresh after the response.
          ctx.waitUntil(revalidate(cacheKey, fetcher));
          return data;
        }
      }
    } catch {
      // Cache miss/corrupt — fall through to Firestore.
    }
  }
  return revalidate(cacheKey, fetcher);
}

type RawDoc = { id: string; data: Record<string, unknown> };

function buildCatalog(docs: RawDoc[]): Catalog {
  const postDocIds: Record<string, string> = {};
  const remoteProjectIds: string[] = [];
  for (const doc of docs) {
    if (isBlogRemoteDoc(doc.data, doc.id)) {
      const postId = typeof doc.data.id === "string" ? doc.data.id : doc.id.replace(/^blog_/, "");
      postDocIds[postId] = doc.id;
    } else {
      remoteProjectIds.push(doc.id);
    }
  }
  return { ...splitCatalogDocs(docs), postDocIds, remoteProjectIds };
}

async function fetchDocsFromRest(masked: boolean): Promise<Catalog | null> {
  try {
    const docs: RawDoc[] = [];
    let pageToken: string | undefined;
    // Collections stay small, but page defensively (3 pages = 3000 docs max).
    for (let page = 0; page < 3; page++) {
      const params = `pageSize=1000${masked ? `&${LISTING_MASK}` : ""}${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ""}`;
      const res = await fetch(`${COLLECTION_URL}?${params}`);
      if (!res.ok) return null;
      const json = (await res.json()) as {
        documents?: { name: string; fields?: Record<string, RestValue> }[];
        nextPageToken?: string;
      };
      for (const doc of json.documents ?? []) {
        const id = doc.name.split("/").pop();
        if (!id) continue;
        docs.push({ id, data: decodeFields(doc.fields ?? {}) });
      }
      pageToken = json.nextPageToken;
      if (!pageToken) break;
    }
    return buildCatalog(docs);
  } catch {
    return null;
  }
}

async function fetchDocFromRest(docId: string): Promise<RawDoc | null> {
  if (!/^[A-Za-z0-9_-]{1,200}$/.test(docId)) return null;
  try {
    const res = await fetch(`${COLLECTION_URL}/${docId}`);
    if (!res.ok) return null;
    const json = (await res.json()) as { name?: string; fields?: Record<string, RestValue> };
    return { id: docId, data: decodeFields(json.fields ?? {}) };
  } catch {
    return null;
  }
}

/** Masked listing catalog — every public listing page, sitemap and params. */
export const fetchCatalogServer = cache(async (): Promise<Catalog | null> => {
  const ctx = await workerCtx();
  return cachedJson("list", () => fetchDocsFromRest(true), ctx);
});

/** Unmasked full catalog — rescue path when a single-doc fetch fails. */
export const fetchCatalogServerFull = cache(async (): Promise<Catalog | null> => {
  const ctx = await workerCtx();
  return cachedJson("list-full", () => fetchDocsFromRest(false), ctx);
});

/** One full Firestore document by id — detail-page hydration. */
export const fetchCatalogDocServer = cache(async (docId: string): Promise<RawDoc | null> => {
  const ctx = await workerCtx();
  return cachedJson(`doc/${docId}`, () => fetchDocFromRest(docId), ctx);
});
