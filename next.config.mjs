import { fileURLToPath } from "node:url";

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  // This folder is the whole app, also when it sits inside another repository.
  outputFileTracingRoot: fileURLToPath(new URL(".", import.meta.url)),
  poweredByHeader: false,
  // Photos are plain <img>. Cards ask /_next/image for Payload's CDN photos
  // at the width they are shown (lib/card-image): scaled, never cropped.
  // Its widths are the ones listed here; files carry ?v=, so they keep.
  images: {
    remotePatterns: [{ protocol: "https", hostname: "cdn.infocom.vn" }],
    deviceSizes: [640, 828, 1080, 1200],
    imageSizes: [256, 384],
    formats: ["image/webp"],
    minimumCacheTTL: 2592000,
  },
  // Types are still checked; a parent folder's ESLint setup is not this app's.
  eslint: { ignoreDuringBuilds: true },
};

export default nextConfig;
