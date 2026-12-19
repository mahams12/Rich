import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { getBlogPostsWithFallback, posts as seedPosts } from "@/data/posts";
import { site } from "@/data/site";
import { mapBlogDoc } from "@/lib/catalog";
import { fetchCatalogDocServer, fetchCatalogServer, fetchCatalogServerFull } from "@/lib/firebase/rest";
import { isPublicBlogPost } from "@/lib/blogIndexing";
import { BlogPostView } from "./BlogPostView";
import type { BlogPost } from "@/types";

async function catalogPosts(): Promise<BlogPost[]> {
  // Merged remote + bundled posts — the same set the view renders.
  const catalog = await fetchCatalogServer();
  return getBlogPostsWithFallback(catalog?.posts ?? seedPosts);
}

// Slim listing docs carry no article `content`; hydrate the matched post with
// its full Firestore document (edge-cached per doc). Shared between metadata
// and the page render via React cache so the doc is fetched once per request.
const postForSlug = cache(async (slug: string): Promise<{ posts: BlogPost[]; post?: BlogPost }> => {
  const catalog = await fetchCatalogServer();
  const posts = getBlogPostsWithFallback(catalog?.posts ?? seedPosts);
  const slim = posts.find((item) => item.slug === slug && !item.deleted && item.status === "published");
  if (!slim) return { posts };

  const docId = catalog?.postDocIds[slim.id];
  if (!docId) return { posts, post: slim }; // bundled seed post — already complete

  const doc = await fetchCatalogDocServer(docId);
  let data = doc?.data;
  if (!data) {
    // Rescue: the per-doc read failed — fall back to the unmasked collection
    // rather than rendering an article without a body.
    const full = await fetchCatalogServerFull();
    data = full?.posts.find((item) => item.id === slim.id) as Record<string, unknown> | undefined;
  }
  const docData = data ? mapBlogDoc(docId, data) : null;
  const hydrated: BlogPost = {
    ...slim,
    ...(docData ?? {}),
    id: slim.id,
    content: typeof docData?.content === "string" ? docData.content : (slim.content ?? ""),
  };
  // Only the current article needs its body — every other post is used for
  // related-card links. Serializing full `content`/`gallery` for all ~90 posts
  // added ~270 KB of inline RSC payload to every article page.
  const postsForView = posts.map((item) =>
    item.id === slim.id ? hydrated : { ...item, content: "", gallery: undefined },
  );
  return { posts: postsForView, post: hydrated };
});

export async function generateStaticParams() {
  const posts = await catalogPosts();
  return posts.filter((item) => item.status === "published" && !item.deleted).map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const { post } = await postForSlug(slug);
  if (!post) return { title: "Blog post", robots: { index: false } };
  const title = post.seoTitle || `${post.title} | NovexaHub Blog`;
  const description = post.seoDescription || post.excerpt;
  return {
    title,
    description,
    keywords: [...(post.keywords ?? []), ...post.tags, "NovexaHub", "novexahub.live", "software project"],
    alternates: { canonical: `${site.url}/blogs/${post.slug}` },
    robots: isPublicBlogPost(post)
      ? { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } }
      : { index: false, follow: true },
    openGraph: {
      type: "article",
      title: post.title,
      description,
      url: `${site.url}/blogs/${post.slug}`,
      images: post.cover ? [{ url: post.cover }] : undefined,
    },
  };
}

export const dynamic = "force-dynamic";

export default async function BlogPostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { posts, post } = await postForSlug(slug);
  if (!post) notFound();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.seoDescription || post.excerpt,
    datePublished: post.publishedAt || post.createdAt,
    dateModified: post.updatedAt || post.publishedAt || post.createdAt,
    author: { "@type": "Organization", name: post.author || site.name },
    publisher: {
      "@type": "Organization",
      name: site.name,
      url: site.url,
      logo: { "@type": "ImageObject", url: `${site.url}/brand/icon.svg` },
    },
    mainEntityOfPage: `${site.url}/blogs/${post.slug}`,
    keywords: (post.keywords ?? []).join(", "),
    image: post.cover || undefined,
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <BlogPostView initialPosts={posts} />
    </>
  );
}
