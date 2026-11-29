# Architecture notes — how this site is put together

Astro 5, static output, TypeScript strict, plain CSS custom properties (no UI kit).
The site is deliberately **flat documents, not a single mega-page**: every section is
its own route linked from the header; each route composes small components. Adding a
section should feel like adding a folder, not editing a monolith.

## Layout shell

```
BaseLayout.astro
├── <head>            meta/OG/twitter/canonical/noindex, inline theme bootstrap
├── Header.astro      wordmark, primary nav (About · Teaching · Projects · Blog · Contact), theme toggle
└── Footer.astro      name line, university line, copyright, GitHub / X / email
```

`BaseLayout` owns document-level concerns only: metadata, fonts, global CSS
(`styles/tokens.css` + `styles/global.css`), theme bootstrap, header/footer.
Pages never render their own `<head>`.

## Route map

| Route | File | Notes |
|-------|------|-------|
| `/` | `src/pages/index.astro` | Hero, featured projects, notes teaser |
| `/about`, `/contact`, `/404` | `src/pages/*.astro` | Static prose pages |
| `/teaching` | `src/pages/teaching/index.astro` | Notes browser (client-side filter), blog teaser, resources link, vision |
| `/teaching/notes/[slug]` | `src/pages/teaching/notes/[slug].astro` | Revision note detail |
| `/blog` | `src/pages/blog/index.astro` | Top-level blog, month-grouped timeline |
| `/blog/[slug]` | `src/pages/blog/[slug].astro` | Post detail; drafts are noindex "Coming soon" |
| `/projects` | `src/pages/projects/index.astro` | Readiness legend + all projects |
| `/projects/[slug]` | `src/pages/projects/[slug].astro` | Detail: preview, gallery, reason, links, build log |
| `/resources` | `src/pages/resources/index.astro` | Download listings from `content/resources/` |

## Content model

Content is **markdown + a thin typed data layer**, never pages with hard-coded copy:

- `src/content/notes/` — revision notes (`subject`, `topic`, `summary`, `updated`, `draft`)
- `src/content/blog/` — blog posts (`date`, `updated?`, `tags[]`, `draft`)
- `src/content/project-notes/` — dated build log entries (`project` = slug in `data/projects.ts`)
- `src/content/resources/` — download listings (`file` must start with `/assets/downloads/`)
- `src/data/projects.ts` — typed project records (`stage: ready|active|early|concept`, preview kind, tone, reason copy)
- `src/data/site.ts`, `src/data/timeline.ts` — identity and About-page timeline

Schemas live in `src/content.config.ts` (Zod). Adding a **record** never touches
pages. Adding a **namespace** (new destination kind) requires a schema + a page —
that is the one intentional escape hatch, documented in `docs/content-pipeline.md`.

## Component inventory

- `Eyebrow.astro` — the section-eyebrow pattern (mono label with accent dot). Use it instead of hand-rolling the two-element markup.
- `BuildLog.astro` — dated, collapsible build log for a project (fetches and renders `projectNotes` itself; renders nothing when empty).
- `NoteCard`, `ProjectCard`, `Hero`, `Gallery`, `ProjectPreview`, `StatusBadge`, `Avatar`, `TagChip`, `ThemeToggle` — presentational pieces.
- Layout: `Header`, `Footer`, `BaseLayout` (in `layouts/`).

**Extraction rule of thumb:** extract when a block is self-contained *and* either
duplicated or expected to grow — it keeps pages readable and gives the blog room
for its own complex UI later without rewrites.

## Styling system

- Tokens (`styles/tokens.css`): color scales for light/dark (dark is a calm warm
  stone palette; links are parchment, the single accent is muted clay), type scale,
  hairline borders (`--border` = faint, `--border-strong` = indication of an edge),
  sharp radius, one motion curve.
- Global (`styles/global.css`): reset, dark-mode plumbing, `.section-line`, `.rows`,
  `.updated`, `.btn`, `.frame`, and the shared **`.prose`** class for rendered
  markdown bodies (blog, notes, build logs).
- Page-scoped `<style>` blocks own only layout and rhythm of that page; anything
  markdown renders goes through `.prose`.
- No global class names without a BEM-ish page prefix (`.blog-teaser__row`, …).

## Rendering markdown

`astro:content` `render()` + `<Content />`. Bodies are always wrapped in
`<div class="prose">` (optionally with a page-specific class for spacing) so
typography stays consistent and unopinionated.

## Where the pipeline fits

`inbox/` + `pnpm ingest` (see `docs/content-pipeline.md`) writes into the
collections above — it is the "add content without opening the codebase" layer.
The planned Go backend honours the same contract.

## Deliberate non-goals

- No client-side framework: interactivity is two tiny scripts (`scripts/theme.ts`, `scripts/notes-filter.ts`).
- No CMS: the repo is the database; review happens in `git diff`.
- No server runtime: output is fully static (`astro build`, deployed as Cloudflare Workers static assets via `wrangler.jsonc`).
