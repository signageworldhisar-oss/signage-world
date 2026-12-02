import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  turbopack: {
    root: process.cwd(),
  },
  // Keep the admin area and its API out of search engines and caches.
  async headers() {
    const hidden = [
      { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive, nosnippet" },
      { key: "Cache-Control", value: "private, no-store" },
    ];
    return [
      { source: "/admin", headers: hidden },
      { source: "/admin/:path*", headers: hidden },
      { source: "/api/:path*", headers: hidden },
    ];
  },
};

export default nextConfig;
