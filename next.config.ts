import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // The 3D + animation stack ships large client bundles; keep source maps off in prod
  // for smaller output and faster 24/7 loads.
  productionBrowserSourceMaps: false,
  // Allow flag / crest imagery from common open sources used by the seed data.
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "flagcdn.com" },
      { protocol: "https", hostname: "media.api-sports.io" },
      { protocol: "https", hostname: "cdn.sportmonks.com" },
      { protocol: "https", hostname: "crests.football-data.org" },
    ],
  },
};

export default nextConfig;
