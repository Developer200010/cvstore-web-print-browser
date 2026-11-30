import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // sharp is a native module and must stay outside the bundle.
  serverExternalPackages: ["sharp"],
  poweredByHeader: false,
  // The cloud preview reaches the dev server through this hostname.
  allowedDevOrigins: [
    "*.freebuff.site",
    "pv-c7a8c2fb1386-a37l-bf91c37f-7102-4471-9901-bee6b79be985.freebuff.site",
  ],
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
