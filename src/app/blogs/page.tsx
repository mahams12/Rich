import type { Metadata } from "next";
import { getBlogPostsWithFallback, posts as seedPosts } from "@/data/posts";
import { site } from "@/data/site";
import { fetchCatalogServer } from "@/lib/firebase/rest";
import { isPublicBlogPost } from "@/lib/blogIndexing";
import { BlogView } from "./BlogView";

export const metadata: Metadata = {
  title: "Blog — Software Projects, Apps & NovexaHub Insights",
  description:
    "NovexaHub blog on software projects, ready-made websites, mobile apps, AI automation, final-year projects, and how to work with the studio at novexahub.live.",
  keywords: [
    ...site.keywords,
    "software project blog",
    "NovexaHub blog",
    "custom software tips",
    "final year project ideas",
  ],
  alternates: { canonical: `${site.url}/blogs` },
  openGraph: {
    title: "NovexaHub Blog",
    description: "Trends and guides on software projects, websites, apps, and the NovexaHub studio.",
    url: `${site.url}/blogs`,
  },
};

export const dynamic = "force-dynamic";

export default async function BlogPage() {
  const catalog = await fetchCatalogServer();
  // Public listing + sitemap share one rule: templated buyer-guide posts are
  // noindexed and hidden. Cards only need meta — drop content from the payload.
  const posts = getBlogPostsWithFallback(catalog?.posts ?? seedPosts)
    .filter(isPublicBlogPost)
    .map((post) => ({ ...post, content: "", gallery: undefined }));
  return <BlogView initialPosts={posts} />;
}
