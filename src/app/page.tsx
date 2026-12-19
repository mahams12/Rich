import type { Metadata } from "next";
import { getBlogPostsWithFallback, posts as seedPosts } from "@/data/posts";
import { projects as seedProjects, toProjectTeaser } from "@/data/projects";
import { site } from "@/data/site";
import { fetchCatalogServer } from "@/lib/firebase/rest";
import { isPublicBlogSlug, toBlogTeaser } from "@/lib/blogIndexing";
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
  // Teasers only — article bodies, project detail fields and data: URI covers
  // stay out of the home page payload; noindexed posts never appear publicly.
  const initialPosts = getBlogPostsWithFallback(catalog?.posts ?? seedPosts)
    .filter((post) => isPublicBlogSlug(post.slug))
    .map(toBlogTeaser);
  const initialProjects = (catalog?.projects ?? seedProjects).map(toProjectTeaser);
  return <HomeView initialProjects={initialProjects} initialPosts={initialPosts} />;
}
