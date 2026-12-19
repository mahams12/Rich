import type { Metadata } from "next";
import { getBlogPostsWithFallback, posts as seedPosts } from "@/data/posts";
import { projects as seedProjects } from "@/data/projects";
import { site } from "@/data/site";
import { fetchCatalogServer } from "@/lib/firebase/rest";
import { isPublicBlogSlug } from "@/lib/blogIndexing";
import { HomeView } from "./HomeView";

export const metadata: Metadata = {
  title: { absolute: "NovexaHub | Software Development Company & Digital Studio" },
  description:
    "NovexaHub is a worldwide software development company and digital studio: custom websites, mobile apps, ecommerce, SaaS and AI automation — plus ready-made digital products you can buy and customize.",
  alternates: { canonical: site.url },
};

export const dynamic = "force-dynamic";

export default async function Page() {
  const catalog = await fetchCatalogServer();
  // Teasers only — article bodies stay out of the home page payload, and
  // noindexed posts never appear on the public site.
  const initialPosts = getBlogPostsWithFallback(catalog?.posts ?? seedPosts)
    .filter((post) => isPublicBlogSlug(post.slug))
    .map(
      ({ id, slug, title, excerpt, cover, tags, featured, publishedAt, createdAt }) => ({
        id, slug, title, excerpt, cover, tags, featured, publishedAt, createdAt,
      }),
    );
  return <HomeView initialProjects={catalog?.projects ?? seedProjects} initialPosts={initialPosts} />;
}
