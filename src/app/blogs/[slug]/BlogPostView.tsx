"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo } from "react";
import { recordBlogVisit } from "@/lib/blogAnalytics";
import { rememberBlogNavigation } from "@/lib/blogNav";
import { useApp } from "@/components/providers/AppProvider";
import { Badge, Button, Section } from "@/components/ui/Button";
import { blogCoverSources, sizedCover } from "@/lib/blogCovers";
import { CoverFrame } from "@/components/blog/CoverFrame";
import { isStudioAdmin } from "@/lib/admin";
import { isPublicBlogPost, postServiceLinks } from "@/lib/blogIndexing";
import type { BlogPost } from "@/types";

function formatDate(value?: string) {
  if (!value) return "";
  try {
    return new Date(value).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
  } catch {
    return "";
  }
}


function renderInlineLinks(value: string) {
  return value.split(/(\[[^\]]+\]\((?:https?:\/\/|\/)[^)\s]+\)|\*\*[^*]+\*\*)/g).map((part, index) => {
    const link = part.match(/^\[([^\]]+)\]\(((?:https?:\/\/|\/)[^)\s]+)\)$/);
    if (link) {
      if (link[2].startsWith("/")) {
        return <Link key={index} href={link[2]} className="font-semibold text-[#a14b30] underline decoration-[#c45c3a]/40 underline-offset-4 hover:decoration-current">{link[1]}</Link>;
      }
      return <a key={index} href={link[2]} target="_blank" rel="noreferrer" className="font-semibold text-[#a14b30] underline decoration-[#c45c3a]/40 underline-offset-4 hover:decoration-current">{link[1]}</a>;
    }
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={index} className="font-semibold text-ink">{part.slice(2, -2)}</strong>;
    }
    return part;
  });
}

export function BlogPostView({ initialPosts }: { initialPosts?: BlogPost[] }) {
  const { slug } = useParams<{ slug: string }>();
  const { publishedPosts, user, catalogReady, ready } = useApp();
  const availablePosts = catalogReady || !initialPosts?.length ? publishedPosts : initialPosts;
  const post = useMemo(
    () => availablePosts.find((item) => item.slug === slug && !item.deleted),
    [availablePosts, slug],
  );
  useEffect(() => {
    // Wait for auth to resolve so a signed-in admin's own views stay excluded.
    if (ready && post?.status === "published" && !isStudioAdmin(user)) {
      void recordBlogVisit(post.slug).catch(() => undefined);
    }
  }, [post?.slug, post?.status, user, ready]);
  const related = useMemo(() => {
    if (!post) return [];
    const currentTags = new Set((post.tags || []).map((tag) => tag.toLowerCase()));
    return availablePosts
      .filter((item) => item.id !== post.id && isPublicBlogPost(item))
      .map((item) => ({
        item,
        score: (item.tags || []).filter((tag) => currentTags.has(tag.toLowerCase())).length,
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map(({ item }) => item);
  }, [post, availablePosts]);

  if (!post || (post.status !== "published" && !isStudioAdmin(user))) {
    return (
      <Section>
        <h1 className="display text-3xl">Post not found</h1>
        <p className="mt-3 text-muted">This article may be unpublished or moved.</p>
        <Button href="/blogs" className="mt-6">Back to blog</Button>
      </Section>
    );
  }

  const contentBlocks = post.content
    .split(/\n\s*\n+/)
    .map((item) => {
      const trimmed = item.replace(/\n[\t ]+/g, "\n").trim();
      if (/^https:\/\/novexahub\.live(?:\/[a-zA-Z0-9/_-]*)?(?:#[a-zA-Z0-9_-]+)?$/.test(trimmed)) return trimmed;
      return trimmed.replace(/https?:\/\/(?:www\.)?novexahub\.live(?:\/[a-zA-Z0-9/_-]*)?(?:#[a-zA-Z0-9_-]+)?/g, "").trim();
    })
    .filter(Boolean);

  return (
    <Section className="max-w-5xl">
      {isStudioAdmin(user) ? (
        <div className="mb-6 flex flex-wrap gap-2">
          <Badge>Admin</Badge>
          <Button href={`/admin/blog/${post.id}`} variant="ghost" className="px-3 py-1.5 text-xs">
            Edit post
          </Button>
        </div>
      ) : null}
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#a14b30]">
        {post.featured ? "Featured" : "Blog"} · {formatDate(post.publishedAt || post.createdAt)}
      </p>
      <h1 className="display mt-3 text-4xl leading-tight sm:text-5xl">{post.title}</h1>
      <p className="mt-4 max-w-3xl text-lg text-[#6d655d]">{post.excerpt}</p>
      <p className="mt-3 text-sm text-muted">By {post.author}</p>

      <CoverFrame
        src={sizedCover(blogCoverSources(post).src, 1400)}
        fallbackSrc={sizedCover(blogCoverSources(post).fallbackSrc, 1400)}
        alt={post.title}
        eager
        className="relative mx-auto mt-7 aspect-[16/9] w-full max-w-3xl overflow-hidden rounded-xl border border-black/10"
      />

      <article className="mx-auto mt-8 max-w-3xl space-y-5 text-[1.05rem] leading-8 text-ink">
        {contentBlocks.map((block, index) => {
          const key = `${index}-${block.slice(0, 32)}`;
          const isCtaUrl = (value: string) => /^https:\/\/novexahub\.live\/[a-zA-Z0-9/_-]*(?:#[a-zA-Z0-9_-]+)?$/.test(value);
          if (isCtaUrl(block)) {
            if (index > 0 && isCtaUrl(contentBlocks[index - 1])) return null;
            let end = index;
            while (end + 1 < contentBlocks.length && isCtaUrl(contentBlocks[end + 1])) end += 1;
            const labels: Record<string, string> = {
              "/services": "Explore our services",
              "/custom-software-development": "Explore custom software",
              "/portfolio": "View our portfolio",
              "/contact": "Discuss your project",
            };
            return (
              <div key={key} className="flex flex-wrap gap-3">
                {contentBlocks.slice(index, end + 1).map((url) => {
                  const href = url.replace("https://novexahub.live", "");
                  return <Button key={url} href={href} variant="ghost">{labels[href] || "Explore NovexaHub"}</Button>;
                })}
              </div>
            );
          }
          if (block.startsWith("### ")) {
            return <h3 key={key} className="pt-3 text-xl font-bold leading-snug text-ink">{block.slice(4)}</h3>;
          }
          if (block.startsWith("# ")) {
            return <h2 key={key} className="pt-5 text-3xl font-bold leading-snug text-ink">{block.slice(2)}</h2>;
          }
          if (block.startsWith("## ")) {
            return <h2 key={key} className="pt-5 text-2xl font-bold leading-snug text-ink">{block.slice(3)}</h2>;
          }
          if (block.split("\n").every((line) => line.startsWith("- "))) {
            return <ul key={key} className="list-disc space-y-2 pl-6">{block.split("\n").map((line, itemIndex) => <li key={itemIndex}>{renderInlineLinks(line.slice(2))}</li>)}</ul>;
          }
          if (block.split("\n").every((line) => /^\d+\. /.test(line))) {
            return <ol key={key} className="list-decimal space-y-2 pl-6">{block.split("\n").map((line, itemIndex) => <li key={itemIndex}>{renderInlineLinks(line.replace(/^\d+\. /, ""))}</li>)}</ol>;
          }
          return <p key={key}>{renderInlineLinks(block)}</p>;
        })}
      </article>

      {post.gallery && post.gallery.length > 1 ? (
        <div className="mx-auto mt-8 grid max-w-3xl gap-3 sm:grid-cols-3">
          {post.gallery.slice(1).map((src) => (
            <CoverFrame
              key={src}
              src={sizedCover(src, 640)}
              alt=""
              className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-black/10"
            />
          ))}
        </div>
      ) : null}

      {post.tags.length ? (
        <div className="mx-auto mt-8 flex max-w-3xl flex-wrap gap-2">
          {post.tags.map((tag) => (
            <span key={tag} className="rounded-full border border-black/10 px-3 py-1 text-xs font-semibold text-muted">
              {tag}
            </span>
          ))}
        </div>
      ) : null}

      {postServiceLinks[post.slug] ? (
        <p className="mx-auto mt-8 max-w-3xl rounded-2xl border border-black/10 bg-card px-5 py-4 text-sm text-[#4a433c]">
          Working on this? See our{" "}
          <Link href={postServiceLinks[post.slug]!.href} className="font-semibold text-[#a14b30] underline decoration-[#c45c3a]/40 underline-offset-4 hover:decoration-current">
            {postServiceLinks[post.slug]!.label}
          </Link>{" "}
          — scope and pricing are agreed before anything starts.
        </p>
      ) : null}

      <div className="mx-auto mt-10 flex max-w-3xl flex-wrap gap-3 border-t border-black/10 pt-8">
        <Button href="/contact">Enquire with NovexaHub</Button>
        <Button href="/portfolio" variant="ghost">See portfolio</Button>
        <Button href="/blogs" variant="ghost">All posts</Button>
      </div>

      {related.length ? (
        <section className="mx-auto mt-12 max-w-5xl">
          <div className="mb-5 flex items-end justify-between gap-4 border-b border-black/10 pb-3">
            <h2 className="display text-2xl">Related reading</h2>
            <Link href="/blogs" className="text-sm font-semibold text-[#a14b30] hover:underline">All articles</Link>
          </div>
          <div className="grid items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((item) => (
              <Link key={item.id} href={`/blogs/${item.slug}`} onClick={() => rememberBlogNavigation(item.slug)} className="group block overflow-hidden rounded-2xl border border-black/[0.09] bg-[#fffcf8] no-underline transition hover:-translate-y-1 hover:shadow-[0_14px_30px_rgba(22,17,14,0.08)]">
                <CoverFrame
                  src={sizedCover(blogCoverSources(item).src, 640)}
                  fallbackSrc={sizedCover(blogCoverSources(item).fallbackSrc, 640)}
                  alt={`${item.title} article cover`}
                  className="relative aspect-[16/9] w-full overflow-hidden"
                  imgClassName="absolute inset-0 h-full w-full object-cover object-center transition duration-500 group-hover:scale-[1.025]"
                />
                <div className="p-4">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#a14b30]">{item.tags?.[0] || "Insights"}</p>
                  <h3 className="mt-2 line-clamp-2 text-base font-bold leading-snug text-[#211a16] group-hover:text-[#a14b30]">{item.title}</h3>
                  <p className="mt-2 line-clamp-2 text-sm leading-6 text-[#756b63]">{item.excerpt}</p>
                  <span className="mt-3 inline-flex text-sm font-semibold text-[#211a16]">Read article →</span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </Section>
  );
}
