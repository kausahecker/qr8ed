import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  typescript: { ignoreBuildErrors: true },
  output: "standalone",
  cacheComponents: true,
  partialPrefetching: true,
  async redirects() {
    return [
      { source: "/history", destination: "/", permanent: true },
      { source: "/discover", destination: "/explore", permanent: true },
      { source: "/library", destination: "/explore", permanent: true },
      { source: "/friends", destination: "/community", permanent: true },
      { source: "/critics", destination: "/community?tab=reviews", permanent: true },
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
