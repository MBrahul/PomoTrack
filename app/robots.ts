import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{
      userAgent: "*",
      allow: ["/", "/pomodoro-technique", "/signup", "/login", "/u/"],
      disallow: ["/timer", "/tasks", "/stats", "/rooms", "/chat", "/friends", "/leaderboard", "/profile", "/settings", "/admin", "/auth/", "/reset-password", "/offline"],
    }],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
