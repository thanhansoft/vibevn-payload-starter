import { fileURLToPath } from "node:url";

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  // This folder is the whole app, also when it sits inside another repository.
  outputFileTracingRoot: fileURLToPath(new URL(".", import.meta.url)),
  poweredByHeader: false,
  // Photos come from Payload's CDN and stock libraries; plain <img> is used.
  images: { unoptimized: true },
  // Types are still checked; a parent folder's ESLint setup is not this app's.
  eslint: { ignoreDuringBuilds: true },
};

export default nextConfig;
