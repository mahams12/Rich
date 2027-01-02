import type { BlogPost } from "@/types";

// Curated local covers take precedence over stale or invalid stored URLs.
// Keep this map in the client bundle: BlogView uses it to render committed SVG covers
// when catalog records omit a usable stored image URL.
const fallbackCovers: Record<string, string> = {
  "enterprise-passkey-deployment-guide": "/blog-covers/enterprise-passkey-deployment-guide.svg",
  "ai-code-verification-gates-production-quality": "/blog-covers/ai-code-verification-gates-production-quality.svg",
  "android-photo-privacy-how-pictures-leak-protect-them": "/blog-covers/android-photo-privacy-how-pictures-leak-protect-them.svg",
  "multi-agent-systems-enterprise-architecture-governance": "/blog-covers/multi-agent-systems-enterprise-architecture-governance.svg",
  "claude-5-6-api-integration-migration-production-checklist": "/blog-covers/claude-5-6-api-integration-migration-production-checklist.svg",
  "web-accessibility-audit-wcag-22-continuous-quality": "/blog-covers/web-accessibility-audit-wcag-22-continuous-quality.svg",
  "opentelemetry-semantic-conventions-production-observability": "/blog-covers/opentelemetry-semantic-conventions-production-observability.svg",
  "data-contract-management-enterprise-data-quality-governance": "/blog-covers/data-contract-management-enterprise-data-quality-governance.svg",
  "database-connection-pooling-architecture-scaling": "/blog-covers/database-connection-pooling-architecture-scaling.svg",
  "feature-flag-management-platform-rollout-governance": "/blog-covers/feature-flag-management-platform-rollout-governance.svg",
  "electronic-signature-platform-selection": "/blog-covers/electronic-signature-platform-procurement-buyer-guide.svg",
  "api-management-platform-governance-integration-scale": "/blog-covers/api-management-platform-governance-integration-scale.svg",
  "software-source-code-escrow-business-continuity": "/blog-covers/software-source-code-escrow-business-continuity.svg",
  "event-streaming-platforms-enterprise-architecture": "/blog-covers/event-streaming-platform-selection-business-buyer-guide.svg",
  "master-data-management-platform-selection-enterprise-data": "/blog-covers/master-data-management-platform-selection-enterprise-data.svg",
  "post-quantum-cryptography-readiness-business-buyer-guide": "/blog-covers/post-quantum-cryptography-readiness-business-buyer-guide.svg",

  "business-intelligence-dashboard-development-buyer-guide": "/blog-covers/business-intelligence-dashboard-development-buyer-guide.svg",
  "cloud-cost-optimization-saas-business-guide": "/blog-covers/cloud-cost-optimization-saas-business-guide.svg",
  "website-localization-internationalization-business-guide": "/blog-covers/website-localization-internationalization-business-guide.svg",
  "customer-portal-development-business-buyers-guide": "/blog-covers/customer-portal-development-business-buyers-guide.svg",
  "custom-crm-development-build-vs-buy-business-guide": "/blog-covers/custom-crm-development-build-vs-buy-business-guide.svg",
  "software-total-cost-of-ownership-business-buyer-guide": "/blog-covers/software-total-cost-of-ownership-business-buyer-guide.svg",
  "software-end-of-life-vendor-support-buyer-guide": "/blog-covers/software-end-of-life-vendor-support-buyer-guide.svg",
  "digital-accessibility-procurement-wcag-22-buyer-guide": "/blog-covers/digital-accessibility-procurement-wcag-22-buyer-guide.svg",
  "business-data-migration-checklist-software-switch": "/blog-covers/business-data-migration-checklist-software-switch.svg",
  "legacy-application-modernization-incremental-migration-guide": "/blog-covers/legacy-application-modernization-incremental-migration-guide.svg",
  "native-vs-cross-platform-app-development-business-guide": "/blog-covers/native-vs-cross-platform-app-development-business-guide.svg",
  "user-acceptance-testing-software-project-buyer-guide": "/blog-covers/user-acceptance-testing-software-project-buyer-guide.svg",
  "software-maintenance-and-support-services-business-guide": "/blog-covers/software-maintenance-and-support-services-business-guide.svg",
  "custom-software-development-pakistan-beyond-spreadsheets": "/blog-covers/custom-software-development-pakistan-beyond-spreadsheets.svg",
  "ai-workflow-automation-services-business-guide": "/blog-covers/ai-workflow-automation-services-business-guide.svg",
  "website-accessibility-checklist-pakistani-businesses": "/blog-covers/website-accessibility-checklist-pakistani-businesses.svg",
  "saas-subscription-billing-integration-guide": "/blog-covers/saas-subscription-billing-integration-guide.svg",
  "b2b-ecommerce-development-pakistan-buyer-portal-guide": "/blog-covers/b2b-ecommerce-development-pakistan-buyer-portal-guide.svg",
  "ai-customer-support-automation-guide": "/blog-covers/ai-customer-support-automation-guide.svg",
  "business-website-redesign-pakistan-launch-guide": "/blog-covers/business-website-redesign-pakistan-launch-guide.svg",
  "multi-vendor-marketplace-development-build-guide": "/blog-covers/multi-vendor-marketplace-development-build-guide.svg",
  "business-process-automation-pakistan-workflow-guide": "/blog-covers/business-process-automation-pakistan-workflow-guide.svg",
  "how-to-choose-a-software-project-partner-novexahub": "/blog-covers/how-to-choose-a-software-project-partner-novexahub.svg",
  "ready-made-websites-vs-custom-software-projects": "/blog-covers/ready-made-websites-vs-custom-software-projects.svg",
  "mobile-app-and-flutter-software-projects-for-startups": "/blog-covers/mobile-app-and-flutter-software-projects-for-startups.svg",
  "final-year-software-project-ideas-and-studio-support": "/blog-covers/final-year-software-project-ideas-and-studio-support.svg",
  "ai-automation-software-projects-for-growing-businesses": "/blog-covers/ai-automation-software-projects-for-growing-businesses.svg",
  "what-is-novexahub-digital-studio-explained": "/blog-covers/what-is-novexahub-digital-studio-explained.svg",
  "business-website-checklist-2026": "/blog-covers/business-website-checklist-2026.svg",
  "how-to-plan-software-integrations-before-development": "/blog-covers/how-to-plan-software-integrations-before-development.svg",
  "ecommerce-product-page-design-practical-buying-guide": "/blog-covers/ecommerce-product-page-design-practical-buying-guide.svg",
  "shopify-expiring-offline-access-token-migration-2027": "/blog-covers/shopify-expiring-offline-access-token-migration-2027.svg",
  "website-development-cost-2026": "/blog-covers/website-development-cost-2026.svg",
  "mobile-app-development-cost-pakistan-2026-budget-guide": "/blog-covers/mobile-app-development-cost-pakistan-2026-budget-guide.svg",
  "ecommerce-platform-selection-2026-international-business-guide": "/blog-covers/ecommerce-platform-selection-2026-international-business-guide.svg",
  // The stored cover on this post is a base64 data URI (~124 KB inlined into
  // every payload); the extracted photo is served from /blog-covers instead.
  "how-small-shops-can-automate-order-updates-without-expensive-software": "/blog-covers/how-small-shops-can-automate-order-updates-without-expensive-software.jpg",
  "custom-erp-software-cost-pakistan-2026-guide": "/blog-covers/custom-erp-software-cost-pakistan-2026-guide.svg",
  "ai-invoice-processing-automation-business-guide": "/blog-covers/ai-invoice-processing-automation-business-guide.svg",
  "multi-tenant-saas-architecture-guide": "/blog-covers/multi-tenant-saas-architecture-guide.svg",
  "website-maintenance-checklist-pakistan-businesses": "/blog-covers/website-maintenance-checklist-pakistan-businesses.svg",
  "custom-web-application-development-guide": "/blog-covers/custom-web-application-development-guide.svg",
  "ecommerce-payment-integration-pakistan-guide": "/blog-covers/ecommerce-payment-integration-pakistan-guide.svg",
  "enterprise-search-implementation-business-buyer-guide": "/blog-covers/enterprise-search-implementation-business-buyer-guide.svg",
  "software-requirements-specification-business-buyer-guide": "/blog-covers/software-requirements-specification-business-buyer-guide.svg",
  "saas-service-level-agreement-buyer-guide": "/blog-covers/saas-service-level-agreement-buyer-guide.svg",
  "saas-exit-planning-data-portability-business-guide": "/blog-covers/saas-exit-planning-data-portability-business-guide.svg",
  "disaster-recovery-testing-business-software-buyer-guide": "/blog-covers/disaster-recovery-testing-business-software-buyer-guide.svg",
  "software-implementation-governance-business-guide": "/blog-covers/software-implementation-governance-business-guide.svg",
  "cloud-migration-readiness-business-checklist": "/blog-covers/cloud-migration-readiness-business-checklist.svg",
  "saas-identity-access-management-buyer-guide": "/blog-covers/saas-identity-access-management-buyer-guide.svg",
  "api-integration-testing-business-systems-guide": "/blog-covers/api-integration-testing-business-systems-guide.svg",
  "business-data-retention-deletion-policy-guide": "/blog-covers/business-data-retention-deletion-policy-guide.svg",
  "software-acceptance-criteria-business-buyer-guide": "/blog-covers/software-acceptance-criteria-business-buyer-guide.svg",
  "process-mining-software-business-buyer-guide": "/blog-covers/process-mining-software-business-buyer-guide.svg",
  "digital-product-passport-software-business-buyer-guide": "/blog-covers/digital-product-passport-software-business-buyer-guide.svg",
  "contract-lifecycle-management-software-business-buyer-guide": "/blog-covers/contract-lifecycle-management-software-business-buyer-guide.svg",
  "observability-pipeline-platforms-enterprise-buyer-guide": "/blog-covers/observability-pipeline-platforms-enterprise-buyer-guide.svg",
  "nextjs-turbopack-webpack-migration-planning": "/blog-covers/nextjs-turbopack-webpack-migration-planning.svg",
  "mcp-server-security-enterprise-ai-integrations": "/blog-covers/mcp-server-security-enterprise-ai-integrations.svg",
  "openssh-10-7-enterprise-hardening-upgrade-planning": "/blog-covers/openssh-10-7-enterprise-hardening-upgrade-planning.svg",
  "github-secret-scanning-ai-oauth-token-protection": "/blog-covers/github-secret-scanning-ai-oauth-token-protection.svg",
  "finops-cost-allocation-focus-15-cloud-saas-ai-spend": "/blog-covers/finops-cost-allocation-focus-15-cloud-saas-ai-spend.jpg",
  };

/**
 * Cover candidates for a post, best first. The stored cover (uploaded to
 * Firebase Storage or an external URL saved on the record) wins; curated
 * per-slug covers act as the runtime fallback for records whose stored URL
 * is stale or undeliverable. If nothing exists, both are undefined.
 */
export function blogCoverSources(post: Pick<BlogPost, "slug" | "title" | "cover">): {
  src?: string;
  fallbackSrc?: string;
} {
  const stored = post.cover?.trim() || undefined;
  const isFirebaseUpload = Boolean(stored && /firebasestorage\.googleapis\.com|\.firebasestorage\.app/i.test(stored));
  const local = fallbackCovers[post.slug];
  const src = isFirebaseUpload ? stored : local || stored;
  const fallbackSrc = isFirebaseUpload ? local : undefined;
  return { src, fallbackSrc };
}

/**
 * Rewrite an Unsplash (imgix) URL to the width actually rendered, so cards
 * don't download hero-sized files. Non-Unsplash sources pass through.
 */
export function sizedCover(src: string | undefined, width: number): string | undefined {
  if (!src || !src.startsWith("https://images.unsplash.com/")) return src;
  try {
    const url = new URL(src);
    url.searchParams.set("w", String(width));
    if (!url.searchParams.has("q")) url.searchParams.set("q", "80");
    return url.toString();
  } catch {
    return src;
  }
}