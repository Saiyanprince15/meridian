import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Development allows any HTTPS host so source thumbnails render.
    // In production, tighten this to your outlet domains + S3 public host —
    // see DEPLOYMENT.md §5.
    remotePatterns: [{ protocol: "https", hostname: "**" }],
    formats: ["image/avif", "image/webp"],
  },
  // Trust posture: send as little referrer information to source sites as
  // is compatible with letting them see traffic comes from us.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
    ];
  },
};

export default nextConfig;
