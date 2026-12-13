import createMDX from "@next/mdx";

/** @type {import('next').NextConfig} */
const nextConfig = {
  pageExtensions: ["js", "jsx", "md", "mdx", "ts", "tsx"],
  images: {
    minimumCacheTTL: 2678400, // 31 days — covers and post images never change
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
        ],
      },
    ];
  },
};

const withMDX = createMDX({
  options: {
    // Plugin names as strings so Turbopack (the Next 16 default bundler) can load them
    remarkPlugins: ["remark-gfm"],
    // Keep in step with lib/mdxOptions.ts, which is what actually renders posts
    // (via MDXRemote). Nothing in app/ is a .md/.mdx page today, so this only
    // matters if one is added. Mermaid fences are skipped by the wrapper there.
    rehypePlugins: [
      "rehype-slug",
      ["rehype-pretty-code", { theme: { dark: "github-dark-dimmed", light: "github-light" }, keepBackground: false }],
    ],
  },
});

export default withMDX(nextConfig);
