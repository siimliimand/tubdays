import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Title, canonical and robots go in <head> for every user agent. Streamed metadata lands in <body>,
  // which crawlers that run no JavaScript (most AI ones) miss. The data behind it is cached.
  htmlLimitedBots: /.*/,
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
