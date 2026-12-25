// Which posts belong in Google's index (and the public blog surfaces).
// The templated *-buyer-guide / *-business-guide / *-pakistan batches dilute
// topical focus and sit in "discovered, not indexed" — they stay reachable by
// direct URL for existing backlinks but are noindexed and removed from the
// sitemap, listing, related posts and homepage showcase.
import type { BlogPost } from "@/types";

const CUT_PATTERNS =
  /buyer-guide|buyers-guide|buying-guide|business-guide|business-checklist|business-roadmap|business-systems-guide|procurement|pakistan/i;

// Posts matching a cut pattern that still earn their place — each is linked
// from a service page or answers a buying question the studio sells against.
const KEEP_SLUGS = new Set([
  "ecommerce-product-page-design-practical-buying-guide",
  "website-development-agency-business-buyer-guide",
  "software-requirements-specification-business-buyer-guide",
  // Current December 2026 enterprise guides: substantial original articles, not templated buyer-guide batches.
  "observability-pipeline-platforms-enterprise-buyer-guide",
  "enterprise-ai-agent-identity-governance-buyer-guide",
  "business-intelligence-dashboard-development-buyer-guide",
  "ecommerce-platform-selection-2026-international-business-guide",
  // Substantive redesign-migration guide, not a templated post — slug trips
  // the `pakistan` pattern but the content earns indexing.
  "business-website-redesign-pakistan-launch-guide",
]);

// Slug-only check for slim shapes (teasers) that do not carry status/deleted.
export function isPublicBlogSlug(slug: string): boolean {
  return KEEP_SLUGS.has(slug) || !CUT_PATTERNS.test(slug);
}

export function isPublicBlogPost(post: Pick<BlogPost, "slug" | "status" | "deleted">): boolean {
  if (post.status !== "published" || post.deleted) return false;
  return isPublicBlogSlug(post.slug);
}

// Card/teaser views only read these fields — projecting them keeps the RSC
// payload small when a whole catalog is serialized into a page (~2 KB/post
// -> ~250 B/post). Anything a detail page needs stays on the hydrated post.
export function toBlogTeaser(post: BlogPost): BlogPost {
  return {
    id: post.id,
    slug: post.slug,
    title: post.title,
    excerpt: post.excerpt,
    // A cover stored as a data: URI inlines the whole image into every page
    // that lists the post (~124 KB seen live). Cards fall back to the curated
    // per-slug/category covers instead; the hydrated post keeps the real one.
    cover: post.cover?.startsWith("data:") ? undefined : post.cover,
    tags: post.tags,
    featured: post.featured,
    status: post.status,
    deleted: post.deleted,
    publishedAt: post.publishedAt,
    createdAt: post.createdAt,
  } as BlogPost;
}

// Exact-match service anchors rendered under each kept article — feeds
// internal links from informational posts into the commercial pages.
export const postServiceLinks: Record<string, { href: string; label: string }> = {
  "business-website-checklist-2026": { href: "/web-development", label: "web development services" },
  "website-development-cost-2026": { href: "/web-development", label: "web development services" },
  "ready-made-websites-vs-custom-software-projects": { href: "/software-projects", label: "ready-made software projects" },
  "custom-web-application-development-guide": { href: "/custom-software-development", label: "custom web application development" },
  "website-development-agency-business-buyer-guide": { href: "/web-development", label: "web development agency services" },
  "business-website-redesign-pakistan-launch-guide": { href: "/web-development", label: "website redesign services" },
  "mobile-app-and-flutter-software-projects-for-startups": { href: "/mobile-app-development", label: "mobile app development services" },
  "mobile-app-development-partner-checklist-2026": { href: "/mobile-app-development", label: "mobile app development partner" },
  "native-vs-cross-platform-app-development-business-guide": { href: "/mobile-app-development", label: "mobile app development services" },
  "how-to-plan-software-integrations-before-development": { href: "/custom-software-development", label: "custom software development" },
  "how-to-choose-a-software-project-partner-novexahub": { href: "/custom-software-development", label: "custom software development company" },
  "software-requirements-specification-business-buyer-guide": { href: "/custom-software-development", label: "custom software development services" },
  "business-intelligence-dashboard-development-buyer-guide": { href: "/custom-software-development", label: "dashboard development services" },
  "how-to-scope-a-saas-mvp-before-development": { href: "/saas-development", label: "SaaS MVP development" },
  "multi-tenant-saas-architecture-guide": { href: "/saas-development", label: "SaaS development services" },
  "saas-subscription-billing-integration-guide": { href: "/saas-development", label: "SaaS development services" },
  "saas-user-onboarding-activation-guide": { href: "/saas-development", label: "SaaS development company" },
  "ecommerce-product-page-design-practical-buying-guide": { href: "/ecommerce-development", label: "ecommerce development services" },
  "ecommerce-development-services-complete-store-build-guide": { href: "/ecommerce-development", label: "ecommerce development company" },
  "ecommerce-platform-selection-2026-international-business-guide": { href: "/ecommerce-development", label: "ecommerce development services" },
  "multi-vendor-marketplace-development-build-guide": { href: "/ecommerce-development", label: "marketplace development services" },
  "ai-automation-software-projects-for-growing-businesses": { href: "/ai-automation", label: "AI automation services" },
  "ai-customer-support-automation-guide": { href: "/ai-chatbot-development", label: "AI chatbot development" },
  "final-year-software-project-ideas-and-studio-support": { href: "/software-projects", label: "final year software projects" },
  "core-web-vitals-single-page-apps-practical-audit-guide": { href: "/web-development", label: "web development services" },
  "shopify-expiring-offline-access-token-migration-2027": { href: "/ecommerce-development", label: "ecommerce development services" },
  "what-is-novexahub-digital-studio-explained": { href: "/services", label: "NovexaHub services" },
};
