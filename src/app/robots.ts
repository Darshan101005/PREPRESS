import type { MetadataRoute } from "next";

const SITE_URL = (process.env.NEXT_PUBLIC_APP_URL || "https://tryprepress.xyz").replace(/\/$/, "");

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/api/site-settings"],
        disallow: ["/admin", "/admin/", "/api/", "/auth", "/profile", "/coins"],
      },
      {
        userAgent: [
          "Googlebot",
          "Bingbot",
          "OAI-SearchBot",
          "ChatGPT-User",
          "ClaudeBot",
          "PerplexityBot",
          "Google-Extended",
          "Applebot",
        ],
        allow: [
          "/",
          "/studio",
          "/tools",
          "/tools/",
          "/pricing",
          "/faq",
          "/contact",
          "/privacy",
          "/terms",
          "/refund-policy",
          "/sitemap.xml",
          "/llms.txt",
          "/llms-full.txt",
          "/api/site-settings",
        ],
        disallow: ["/admin", "/admin/", "/api/", "/auth", "/profile", "/coins"],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
