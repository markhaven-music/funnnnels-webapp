import type { NextConfig } from "next";

// Production builds ask for their files (Next's own scripts and styles, the
// funnels' pictures in public/funnels, the pings) at funnnnels.com directly.
// The funnel pages live on m.thegrind.studio, a second Vercel project that
// forwards every path here, so a relative file was counted twice (lib/media.ts).
const MEDIA_ORIGIN = process.env.VERCEL_ENV === "production" ? "https://funnnnels.com" : "";

const nextConfig: NextConfig = {
  assetPrefix: MEDIA_ORIGIN || undefined,
  env: { MEDIA_ORIGIN },
  // Lets a phone on the same Wi-Fi open the dev server at http://<mac-name>.local:3000
  allowedDevOrigins: ["*.local"],
  // Paid files are all in R2 (lib/r2.ts) since 2026-11-08: nothing in the git-ignored
  // private/ folder ships with a deployment, so no deploy can drop a zip.
  // The funnels' pictures (public/funnels): a returning visitor's browser keeps
  // them for a week instead of asking again each time. A changed picture gets
  // a new file name.
  async headers() {
    // Both are asked from m.thegrind.studio's pages at funnnnels.com (MEDIA_ORIGIN), so fonts,
    // fetches and audio need the CORS header.
    return [
      { source: "/funnels/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }, { key: "Access-Control-Allow-Origin", value: "*" }] },
      { source: "/_next/static/:path*", headers: [{ key: "Access-Control-Allow-Origin", value: "*" }] },
    ];
  },
  // The Famous Beats v2 preview became the live page on 2026-11-10: old /v2 links land on it.
  // The TOP HITS v2 preview became a funnel of its own the same day (/top-hits-chords).
  async redirects() {
    return [
      { source: "/famous-beats-bundle/v2", destination: "/famous-beats-bundle", permanent: false },
      { source: "/famous-beats-bundle/v2/order", destination: "/famous-beats-bundle/order", permanent: false },
      { source: "/top-hits-midi-bundle/v2", destination: "/top-hits-chords", permanent: false },
      { source: "/top-hits-midi-bundle/v2/order", destination: "/top-hits-chords/order", permanent: false },
    ];
  },
};

export default nextConfig;
