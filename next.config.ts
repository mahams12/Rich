import path from "node:path";
import type { NextConfig } from "next";

// Firebase's auth helper is served from the project's firebaseapp domain and
// proxied under our own domain via rewrites below — that's what makes the
// Google consent screen read "novexahub.live" instead of
// "novexahub-live.firebaseapp.com". Must stay in sync with
// NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN and the OAuth redirect URI in Google Cloud.

const firebaseAuthOrigin = `https://${process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "novexahub-live"}.firebaseapp.com`;

const workerSafeAliases = {
  protobufjs: "protobufjs/minimal",
  // Firestore's browser transport does not use the Node gRPC stack. Keep
  // grpc/proto-loader out of the Cloudflare Worker bundle: proto-loader
  // evaluates protobufjs codegen via new Function(), which Workers block
  // (EvalError at module init -> 500 on routes that statically import
  // firebase/firestore in their server graph).
  "@grpc/grpc-js": "./src/lib/grpc-worker-stub.cjs",
  "@grpc/proto-loader": "./src/lib/grpc-worker-stub.cjs",
};

const nextConfig: NextConfig = {
  // Serve blocking (non-streamed) metadata to all agents so title/canonical/
  // robots/OG tags land in <head> — fixes "metadata outside head" audit flags.
  htmlLimitedBots: /.*/,
  compress: true,
  poweredByHeader: false,
  transpilePackages: ["simple-icons"],
  // Lets production hosts load Next.js JS in dev (via /etc/hosts).
  allowedDevOrigins: [
    "novexahub.live",
    "www.novexahub.live",
    "admin.novexahub.live",
    "novexahub.net",
    "www.novexahub.net",
    "admin.novexahub.net",
    "admin.localhost",
  ],
  turbopack: {
    resolveAlias: workerSafeAliases,
  },
  webpack: (config) => {
    config.resolve.alias = {
      ...config.resolve.alias,
      protobufjs: "protobufjs/minimal",
      "@grpc/grpc-js$": path.resolve("src/lib/grpc-worker-stub.cjs"),
      "@grpc/proto-loader$": path.resolve("src/lib/grpc-worker-stub.cjs"),
    };
    return config;
  },
  images: {
    // Route optimization through /api/img so responses carry a long
    // Cache-Control (the worker's built-in /_next/image cannot set headers).
    loader: "custom",
    loaderFile: "./src/lib/image-loader.ts",
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com", pathname: "/**" },
      { protocol: "https", hostname: "cdn.pixabay.com", pathname: "/**" },
      { protocol: "https", hostname: "firebasestorage.googleapis.com", pathname: "/**" },
      { protocol: "https", hostname: "*.firebasestorage.app", pathname: "/**" },
    ],
  },
  async redirects() {
    // Canonical homes for common legal-page URLs payment reviewers use.
    return [
      { source: "/blog", destination: "/blogs", permanent: true },
      // Keep /blog/ -> /blogs a single hop — the trailing-slash rule below
      // would otherwise bounce it through /blog first (a 2-hop chain).
      { source: "/blog/", destination: "/blogs", permanent: true },
      { source: "/blog/:path*", destination: "/blogs/:path*", permanent: true },
      // Pakistan-specific cost guide was rewritten as the global pricing guide.
      { source: "/blogs/website-development-cost-in-pakistan", destination: "/blogs/website-development-cost-2026", permanent: true },
      // Canonicalize trailing slashes in one hop — Search Console flagged the
      // /x/ variants as redirect errors. API routes, the proxied Firebase auth
      // helper and Next internals are excluded so POSTs are never rewritten.
      { source: "/:path((?!(?:api|__|_next)/).+)/", destination: "/:path", permanent: true },
      { source: "/terms-and-conditions", destination: "/terms", permanent: true },
      { source: "/terms-of-service", destination: "/terms", permanent: true },
      { source: "/privacy", destination: "/privacy-policy", permanent: true },
      { source: "/shipping-policy", destination: "/delivery-policy", permanent: true },
      { source: "/shipping", destination: "/delivery-policy", permanent: true },
      { source: "/returns", destination: "/refund-policy", permanent: true },
      { source: "/return-policy", destination: "/refund-policy", permanent: true },
      { source: "/cancellation-policy", destination: "/refund-policy", permanent: true },
    ];
  },
  async rewrites() {
    // Self-host the Firebase auth helper (handler / iframe / init.json) so the
    // custom authDomain works without Firebase Hosting. Google sign-in
    // navigates to <authDomain>/__/auth/handler — proxying keeps it on-domain.
    return [
      { source: "/__/:path*", destination: `${firebaseAuthOrigin}/__/:path*` },
    ];
  },
  async headers() {
    const shared = [
      { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    ];
    return [
      {
        // Everything except Firebase's proxied auth helper paths.
        source: "/((?!__).*)",
        headers: [
          // Allows Google auth windows to communicate with the app.
          { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
          ...shared,
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), browsing-topics=()" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
        ],
      },
      {
        // /__/auth/iframe must be frameable — including cross-subdomain
        // (admin.novexahub.live frames the helper on novexahub.live). XFO can't
        // express that, so it's omitted and CSP scopes the allowed framers.
        // COOP is also left untouched so Firebase's own header passes through.
        source: "/__/:path*",
        headers: [
          ...shared,
          {
            key: "Content-Security-Policy",
            value:
              "frame-ancestors 'self' https://*.novexahub.live http://localhost:* http://*.localhost:*",
          },
        ],
      },
    ];
  },
};

export default nextConfig;

// OpenNext's remote dev runtime is only needed for local development. Running
// it during CI production builds tries to connect to Cloudflare and requires
// an API token that the validation workflow intentionally does not provide.
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
if (process.env.NODE_ENV === "development") initOpenNextCloudflareForDev();
