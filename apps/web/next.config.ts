import type { NextConfig } from "next";

const API_URL = process.env.API_URL ?? "http://localhost:4000";

const nextConfig: NextConfig = {
  // @zchat/ui ships TypeScript source, so Next compiles it.
  transpilePackages: ["@zchat/ui"],
  experimental: {
    // Uploads (PDFs and photos) go through the /api proxy. The API accepts files up to 10 MB;
    // this leaves room for the upload form's own overhead.
    proxyClientMaxBodySize: "12mb",
  },
  // Browser calls to /api/* are proxied to the Express server (no CORS needed).
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${API_URL}/api/:path*` }];
  },
};

export default nextConfig;
