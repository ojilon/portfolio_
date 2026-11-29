# Ojilong Yusuf — Portfolio

A small, fast static portfolio for Ojilong Yusuf, a biology and chemistry teacher trainee at Kyambogo University who also builds practical software tools.

> A teacher in the making who builds the tools education needs.

## Stack

- Astro 5 static site, TypeScript strict mode, and plain CSS custom properties.
- No Tailwind, UI kit, CSS-in-JS, or client framework.
- Self-hosted Noto Sans Variable and JetBrains Mono; no Google Fonts requests.
- Content is maintained in `src/data/` and `src/content/` as TypeScript and Markdown. Ordinary content updates — blog posts, build logs, revision notes, downloadable resources, even adding a project — go through the content inbox (`inbox/` + `pnpm ingest`) and never require editing pages or TypeScript. See `docs/content-pipeline.md`.

The only extra development dependency is `@astrojs/check`, which powers the `pnpm check` validation script. Astro’s built-in content collections handle Markdown; `@astrojs/sitemap` generates the sitemap.

## Requirements and commands

Use Node 20.3+ and pnpm.

- `pnpm install` — install dependencies
- `pnpm dev` — start the local development server
- `pnpm check` — validate Astro and TypeScript files
- `pnpm build` — generate the static site in `dist/`
- `pnpm preview` — serve the generated site locally
- `pnpm ingest` — dry-run the content pipeline in `inbox/`; `pnpm ingest -- --apply` to write changes

## Folder map

```
AGENT_PROMPT.md       build brief and visual reference
README.md             this guide
design/               reference screenshots
docs/content-pipeline.md   the inbox/directive pipeline (read this to update content)
docs/architecture.md  layout, route map, content model, component rules
docs/seo.md            SEO playbook: domain, Search Console, sitemap, keywords
tools/ingest.mjs      dependency-free transitional implementation of the pipeline
inbox/                drop content files here; see inbox/README.md
astro.config.mjs      site URL, sitemap and static output
package.json
pnpm-workspace.yaml  allowlisted esbuild/sharp scripts for fresh pnpm installs
tsconfig.json
public/
  favicon.svg         sprout mark
  og-default.png      default social-sharing image
  robots.txt
  assets/profile.jpg  optional owner photo (add it yourself)
src/
  data/site.ts        name, social links, email and university line
  data/projects.ts    typed project records and detail-page content
  data/timeline.ts    editable About page timeline
  content.config.ts   validated Markdown collection schemas
  content/notes/      Biology and Chemistry revision notes
  content/blog/       blog posts (top-level /blog timeline)
  content/resources/  download listings (files in public/assets/downloads/)
  content/project-notes/  per-project build logs, rendered on project pages
  components/         shared, static Astro components
  layouts/BaseLayout.astro   document metadata, theme bootstrap, header and footer
  pages/              Home, About, Teaching, Projects, Blog, Resources, Contact and 404 routes
  scripts/            small theme toggle and notes filter
  styles/             light/dark tokens and global CSS
```

## Add a project

1. Add an object to `src/data/projects.ts` using the `Project` type.
2. Set its `slug`, summary, tags, readiness `stage` (`ready` / `active` / `early` / `concept`, optional `stageNote`), preview kind, repository URL, reason copy and ISO `updated` date. Use `featured: true` to show it on Home. Add screenshot/gallery paths or release/documentation URLs only when they exist — projects without screenshots render a concept illustration, and links that don’t exist are hidden rather than stubbed.
3. Run `pnpm build`; Astro generates `/projects/<slug>/` and its detail page.

## Update anything from the inbox (preferred)

Drop a markdown file into `inbox/` with directives at the top — no frontend edits needed for blog posts, notes, project build logs, downloadable resources or even new projects. See `inbox/README.md` for the quick reference and `docs/content-pipeline.md` for the full contract, including what happens to foreign content and how the planned Go backend will follow the same instructions.

```md
@target: blog/making-abstract-idea-visible
@action: append
@date: 2026-12-01
@draft: false
```

```
pnpm ingest            # dry run
pnpm ingest -- --apply # write
git add -A && git commit
```

## Add a revision note (manually)

Create `src/content/notes/<slug>.md`:

```md
---
title: My note title
subject: Biology
topic: Cell biology
summary: A short, accurate description.
updated: 2026-11-01
draft: true
---

Write the note here.
```

The note appears on `/teaching#notes` and gets a detail page. Draft notes remain visible but show a “coming soon” message on the detail page, use `noindex`, and are left out of the sitemap. Set `draft: false` when the note is ready to publish.

## Add a blog post (manually)

Create `src/content/blog/<slug>.md` with `title`, `date`, `excerpt`, `tags` and `draft` frontmatter. It appears on `/blog` (month-grouped timeline) and `/blog/<slug>/`; drafts show as “coming soon” and are not indexed.

## Deploy

The site is a static-assets Cloudflare Worker (`wrangler.jsonc`): Cloudflare runs `pnpm run build` (→ `dist/`), then `npx wrangler preview` from the dashboard. Wrangler ≥ 4 requires a `previews` block for that command — `wrangler.jsonc` ships an empty one, which is all it needs. The production fallback lives in `astro.config.mjs` (`https://meetojilongyusuf.yusuf-ojilong.workers.dev`); set `SITE_URL` in the Cloudflare build environment to override it (required when a custom domain is attached). Canonicals, `robots.txt`, the sitemap and all structured data derive from one place — see `docs/seo.md` for the full SEO playbook (custom domain, Search Console, Crawler Hints, keyword strategy).

If the intent is production deploys instead of branch previews, the dashboard deploy command should be `npx wrangler deploy` — either way, `wrangler.jsonc` as-is satisfies the build.

## Content status

The owner’s profile photo lives at `public/assets/profile.jpg`. The contact email is set in `src/data/site.ts`. Project readiness is tracked with the `stage` field in `src/data/projects.ts`: WayerPC (`ready`, v0.3.0, first in every list) and WayDirect (`active`, v0.1.0) are the most developed; the rest are marked `early` or `concept` honestly. Blog posts and revision notes ship as drafts (“coming soon”) until written. WayerPC’s build log (`src/content/project-notes/`, seeded from its real commit history) renders at the bottom of `/projects/wayerpc/`.
