import type { NextConfig } from "next";
import { networkInterfaces } from "node:os";

const isDevelopment = process.env.NODE_ENV === "development";
const developmentHosts = isDevelopment
  ? [...new Set(Object.values(networkInterfaces()).flatMap((addresses) => (addresses || [])
    .filter((address) => address.family === "IPv4" && !address.internal)
    .map((address) => address.address)))]
  : [];
const developmentWebSocketSources = isDevelopment
  ? ["ws://localhost:*", "ws://127.0.0.1:*", ...developmentHosts.map((host) => `ws://${host}:*`)]
  : [];
const contentSecurityPolicy = [
  "default-src 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "object-src 'none'",
  `script-src 'self' 'unsafe-inline'${isDevelopment ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  `connect-src 'self'${developmentWebSocketSources.length ? ` ${developmentWebSocketSources.join(" ")}` : ""}`,
  "worker-src 'self' blob:",
].join("; ");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  ...(isDevelopment ? { allowedDevOrigins: ["localhost", "127.0.0.1", ...developmentHosts] } : {}),
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: contentSecurityPolicy },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "X-DNS-Prefetch-Control", value: "off" },
          { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          ...(process.env.NODE_ENV === "production" ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }] : []),
        ],
      },
      {
        source: "/api/:path*",
        headers: [{ key: "Cache-Control", value: "private, no-store" }],
      },
    ];
  },
};

export default nextConfig;
