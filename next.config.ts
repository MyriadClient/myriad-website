import type { NextConfig } from "next";
import nextra from "nextra";

// The docs (src/content, served at /docs): Nextra, with Pagefind search built after export (see package.json).
const withNextra = nextra({
  contentDirBasePath: "/docs",
  defaultShowCopyCode: true,
  search: { codeblocks: true },
});

const nextConfig: NextConfig = {
  // A Next server (`next start`): most pages are prerendered at build, while the Library, the home page and the sitemap
  // are rendered from Myriad's API and kept for a few minutes, so a new addon or release shows without a deploy.
  trailingSlash: true,
  images: { unoptimized: true },
  basePath: process.env.NEXT_PUBLIC_BASE_PATH || undefined,
  async redirects() {
    return [
      { source: "/llms", destination: "/llms.txt", permanent: true },
      { source: "/llms-full", destination: "/llms-full.txt", permanent: true },
      { source: "/privacy", destination: "/docs/privacy/", permanent: true },
      { source: "/cookies", destination: "/docs/cookies/", permanent: true },
    ];
  },
  async rewrites() {
    // Shared configs: one page for every code; it reads the code from the address.
    return [
      { source: "/config/:code(myriad_[A-Za-z0-9]{6})", destination: "/config/" },
      // The javadoc (public/api, from scripts/javadoc.mjs): its front page.
      { source: "/api", destination: "/api/index.html" },
    ];
  },
  async headers() {
    return [
      // The docs as Markdown for language models (llms.txt, llms-full.txt, /docs/**.md).
      { source: "/:path*.md", headers: [{ key: "Content-Type", value: "text/markdown; charset=utf-8" }] },
      { source: "/llms:rest(.*).txt", headers: [{ key: "Content-Type", value: "text/plain; charset=utf-8" }] },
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

export default withNextra(nextConfig);
