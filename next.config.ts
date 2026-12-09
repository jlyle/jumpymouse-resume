import type { NextConfig } from "next";

// The site is published as plain static files (GitHub Pages).
// There is no server: the browser talks to Supabase directly, and the
// database's row-level security rules are what keep each client's data private.
//
// BASE_PATH is the folder the site lives under:
//   jlyle.github.io/jumpymouse-resume  → "/jumpymouse-resume" (default)
//   a custom domain like resumes.jumpymouse.com → "" (empty)
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "/jumpymouse-resume";

const nextConfig: NextConfig = {
  output: "export",
  basePath,
  trailingSlash: true,
  images: { unoptimized: true },
  poweredByHeader: false,
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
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
