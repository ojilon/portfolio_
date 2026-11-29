import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";

const projectRoot = fileURLToPath(new URL(".", import.meta.url));
const contentRoot = path.join(projectRoot, "src/content");

/** Draft markdown is excluded from the sitemap; routes still build. */
const draftRoutes = new Set();
const draftCollections = [
  { folder: "notes", prefix: "/teaching/notes" },
  { folder: "blog", prefix: "/blog" },
];
for (const { folder, prefix } of draftCollections) {
  const collectionRoot = path.join(contentRoot, folder);
  for (const file of markdownFiles(collectionRoot)) {
    const source = readFileSync(file, "utf8");
    const frontmatter = source.match(/^---\s*\n([\s\S]*?)\n---/)?.[1] ?? "";
    if (!/^draft:\s*true\s*$/m.test(frontmatter)) continue;
    const slug = path.relative(collectionRoot, file).replaceAll(path.sep, "/").replace(/\.md$/, "");
    draftRoutes.add(`${prefix}/${slug}`);
  }
}

function markdownFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(directory, entry.name);
    return entry.isDirectory() ? markdownFiles(fullPath) : entry.name.endsWith(".md") ? [fullPath] : [];
  });
}

export default defineConfig({
  site: process.env.SITE_URL ?? "https://meetojilongyusuf.yusuf-ojilong.workers.dev",
  integrations: [
    sitemap({
      filter: (page) => {
        const pathname = new URL(page).pathname.replace(/\/+$/, "") || "/";
        return !draftRoutes.has(pathname);
      },
      customPages: [
              "https://meetojilongyusuf.yusuf-ojilong.workers.dev",
            ],
    }),
  ],
  output: "static",
  server: { allowedHosts: [".e2b.app"] },
  /** Legacy journal routes moved to the top-level blog. */
  redirects: {
    "/teaching/journal/making-abstract-idea-visible": "/blog/making-abstract-idea-visible",
    "/teaching/journal/practical-starts-before-lab": "/blog/practical-starts-before-lab",
    "/teaching/journal/small-checks-better-feedback": "/blog/small-checks-better-feedback",
    "/teaching/journal": "/blog",
  },
  vite: {
    server: { allowedHosts: [".e2b.app"] },
    resolve: { alias: { "@": path.resolve(projectRoot, "src") } },
  },
});
