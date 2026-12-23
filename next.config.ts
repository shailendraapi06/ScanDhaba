import type { NextConfig } from "next";

const remotePatterns: NonNullable<NextConfig["images"]>["remotePatterns"] = [];

let supabaseOrigin = "";
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
if (supabaseUrl) {
  try {
    const parsed = new URL(supabaseUrl);
    supabaseOrigin = parsed.origin;
    remotePatterns.push({
      protocol: parsed.protocol === "http:" ? "http" : "https",
      hostname: parsed.hostname,
      port: parsed.port || undefined,
      pathname: "/storage/v1/object/public/menu-images/**",
    });
  } catch {
    // Ignore malformed URL; env validation reports it clearly.
  }
}

// Report-Only CSP documents expected origins without risking broken pages.
// Allows: self scripts/styles (Next.js inline hydration/styles), Supabase REST/Realtime/Storage,
// data:/blob: images (QR codes & client photo compression previews), and Google Fonts.
const connectSources = ["'self'"];
const imgSources = ["'self'", "data:", "blob:"];
if (supabaseOrigin) {
  const wsOrigin = supabaseOrigin.replace(/^http/, "ws");
  connectSources.push(supabaseOrigin, wsOrigin);
  imgSources.push(supabaseOrigin);
} else {
  connectSources.push("https://*.supabase.co", "wss://*.supabase.co");
  imgSources.push("https://*.supabase.co");
}

const cspReportOnly = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  `img-src ${imgSources.join(" ")}`,
  `connect-src ${connectSources.join(" ")}`,
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  },
  { key: "Content-Security-Policy-Report-Only", value: cspReportOnly },
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    remotePatterns,
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
