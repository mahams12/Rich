import type { MetadataRoute } from "next";
import { site } from "@/data/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: ["/admin", "/analysis", "/api", "/auth", "/checkout", "/dashboard", "/favourites", "/login", "/register", "/notifications"] },
    ],
    sitemap: `${site.url}/sitemap.xml`,
    host: site.url,
  };
}
