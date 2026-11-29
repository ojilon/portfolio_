# Content pipeline — how dropping a file updates the site

**Status: transitional.** The end state is a small Go backend (planned), deployed
alongside or behind the site. Until that exists, the same directives are
executed by a dependency-free Node CLI, `pnpm ingest`, which edits the repo.
You commit and push; the deploy workflow rebuilds the static site. There is no
hidden state and no server to trust — every operation is printed as a plan
before anything is written.

```
u write file(s) in inbox/  →  pnpm ingest        # dry run, prints the plan
                           →  pnpm ingest -- --apply
                           →  git diff            # review
                           →  git commit && git push
                           →  CI builds; site updates
```

Nothing you drop in `inbox/` reaches the site by existing. It reaches the site
when it is committed.

## Mental model

The pipeline treats `inbox/` as a **mailbox**: you drop one or more files, the
tool parses them into *directives* (instructions at the top of the file, or on
a block inside one big file), **routes** every piece of text to a destination
collection/file, **validates everything first**, and only then performs the
writes, each printed in order. Foreign or unprocessable content never lands on
the site.

Processing order, in one run:

1. **Parse** — every `.md`/`.txt` file is split into its leading directives
   block and body; one big file is further split into `@to`-addressed blocks.
2. **Pair** — non-text assets are paired with a sibling sidecar
   (`sheet.pdf` + `sheet.pdf.md`) or with a manifest's `@file:` reference.
3. **Route** — each chunk gets a destination namespace (`blog/`, `notes/`,
   `project-notes/`, `resources/`, `projects/`) or is set aside as *foreign*.
4. **Validate** — every routed item is checked (dates, slugs, required fields,
   known namespaces). **If anything fails, nothing is written.** You fix the
   offending file and re-run.
5. **Plan** — the full list of operations is printed.
6. **Apply** (`--apply` only) — operations run in order; sources are moved to
   `inbox/done/`; foreign items are copied to `inbox/foreign/` with the reason
   prepended.

## Directive syntax

Two equivalent forms:

**A. Leading `@key: value` lines** (shown below at the top of a file):

```
@target: blog/practical-starts-before-lab
@action: append
@date: 2026-12-01
```

**B. A leading YAML block** (`---` … `---`):

```
---
target: blog/practical-starts-before-lab
action: append
date: 2026-12-01
---
```

**Per-block overrides** inside one big file use the same `@key: value` lines
directly under the `@to …` line. Block directives override the file-level ones;
the file-level `@date` acts as a default for all blocks.

| Directive     | Meaning |
|---------------|---------|
| `@target`     | Destination of this file (or of the first block, when it has no `@to`). |
| `@to <dest>`  | Destination for the block that follows. Destinations look like `blog/my-post`, `notes/mole-concept`, `project-notes/wayerpc`, `projects/add`. |
| `@date`       | **The submission date you assign.** Written as `updated:` (or `date:` for new entries/build logs/resources). Must be a real `YYYY-MM-DD` date. Defaults to today. |
| `@action`     | `append` (default when absent), `replace`, `replace-section`. |
| `@section`    | The markdown heading whose section is replaced by `replace-section` (case-insensitive exact text). Giving `@section` without `@action` implies `replace-section`. Missing heading → the section is appended as a new section at the end. |
| `@title`      | Title for new entries / build logs / resources / projects. |
| `@excerpt`    | Blog excerpt (else derived from the body). |
| `@tags`       | Comma-separated tags for new blog posts. |
| `@subject`    | `Biology` or `Chemistry` (new notes). |
| `@topic`      | Topic label (new notes). |
| `@summary`    | Summary line (new notes). |
| `@draft`      | `true`/`false`. New blog/notes entries default to **draft**; set `false` to publish. For existing entries, flips the flag. `project-notes/` entries publish immediately (they are dated build-log lines, not essays). |
| `@file`       | Asset filename for a `resources/<slug>` manifest. |
| `@description`| One-line resource description (else the sidecar/manifest body). |
| `@type`       | Override the auto-detected file type (`PDF`, `Archive`, `Image`, …). |
| `@size`       | Override the auto-computed size label. |
| `@slug`, `@name`, `@summary`, `@tags`, `@repo`, `@stage`, `@previewKind`, `@tone`, `@reasonTitle`, `@screenshot`, `@docs` | Fields for `projects/add` (see below). |

## Destinations

| Destination           | Writes to | Creates or updates |
|-----------------------|-----------|--------------------|
| `blog/<slug>`         | `src/content/blog/<slug>.md` | Updates existing post; creates with `@title` otherwise. Body appended/replaced; `updated:` set to `@date`. |
| `notes/<slug>`        | `src/content/notes/<slug>.md` | Same semantics as blog; requires `@subject`, `@topic`, `@summary` when creating. |
| `project-notes/<project-slug>` | `src/content/project-notes/<project-slug>-<date>-<slugified-title>.md` | Always creates a dated build-log entry on the project page (open `<details>`, latest first? oldest→newest top-to-bottom). `<project-slug>` must already exist in `src/data/projects.ts`. |
| `resources/<slug>`    | `public/assets/downloads/<asset>` + `src/content/resources/<slug>.md` | Always creates a listing; the asset itself is served under `/assets/downloads/`. |
| `projects/add`        | `src/data/projects.ts` (append at `/* ingest:projects-append */`) | Adds a project to the portfolio — tags, stage, tone, repo link, reason copy. |

## Append vs replace vs replace-section

- **`append`** — the new text is added at the end of the body. Metadata line
  `updated: <@date>` is stamped. Existing content is untouched.
- **`replace`** — the body is replaced entirely. Frontmatter (title, subject,
  tags, …) and the file's identity are preserved; `updated:` is stamped.
- **`replace-section`** — only the content under the heading matching
  `@section:` is replaced (from that heading down to the next heading of equal
  or higher level). If no heading matches, the section is appended at the end.

In all three, the date you give with `@date` is the date shown on the site —
for blog posts and notes that is the "Updated" stamp; for new content it
becomes the creation `date:`. There is no separate "published at" hidden
anywhere; the date in the file is the date on the page.

## Drafts and visibility

Blog and note entries are **drafts by default** — they render in the listings
as "Coming soon" and carry `noindex`, and are linked only as slugs. Pass
`@draft: false` (per block or file-level) to publish. `resources/` and
`project-notes/` have no draft concept by default; pass `@draft: true` to hold
a build log back.

## Assets

- An asset **with** a sidecar or manifest `@target`ed at `resources/<slug>`
  becomes a **downloaded resource**: the file is copied to
  `public/assets/downloads/`, a typed listing (title, type, size, date) is
  created in `src/content/resources/`, and it appears on `/resources`.
- An asset **without** any resource routing is copied to
  `public/assets/uploads/<sanitised-name>` so content files can reference it as
  `/assets/uploads/<name>` (these never appear as downloads).

## Foreign content

If a block's namespace is not one of the five above, the **whole source file**
is copied to `inbox/foreign/<timestamp>-<name>` with

```
Reason: unknown namespace "<ns>" in @target/@to.
```

prepended, and it never reaches the site. Nothing is silently dropped:
`inbox/foreign/` is your quarantine to review, move content out of, or delete.
Likewise: a preamble of prose before the first `@to` with no top-level
`@target` is reported and skipped, never guessed.

## Failure behaviour

Validation happens for every routed item **before any write happens**; any
error aborts the run with exit code 1 and the full list of problems. Examples
that abort the run with zero writes:

```
✗ inbox/update.md: creating a blog post needs @title
✗ inbox/update.md: @date "2026-13-99" is not a valid YYYY-MM-DD date
✗ inbox/update.md: invalid slug "My Post!" in @target/@to — use lowercase a-z0-9-
```

A dry run (`pnpm ingest` without `--apply`) never writes; it prints exactly
what would happen.

## What breaks the contract

The pipeline deliberately refuses to guess. These all stop the run:

- unknown namespace (`@to agriculture/maize`)
- missing required creation fields (`@title`, `@subject`, …)
- invalid dates, invalid slugs, unknown project slug for `project-notes/`
- `projects/add` with a slug that already exists
- `replace-section` without `@section`

## How the planned Go backend will follow these instructions

The transitional CLI is intentionally a faithful port of what the Go service
will do, reading the same files and honouring the same directives:

1. Poll/watch a mailbox (repository `inbox/` folder, later a drop endpoint).
2. Parse the same two directive forms (leading `@key:` block, or leading YAML).
3. Split one big file into `@to`-addressed blocks exactly as above.
4. Route to the same namespaces with the same validation rules.
5. Apply the same actions with the same `updated:` stamping.
6. Commit the result to the repository (the site rebuilds on push) or, if
   deployed with write access, push directly.

Go does not change the contract; it changes where the work runs. This shape was
chosen because:

- Cloudflare Workers static assets (the current host, per
  `wrangler.jsonc`) serves prebuilt files only; it cannot run a Go server process
  for the site. A Go backend would ship as a
  separate Worker/VM/container service, or as a GitHub Action.
- Keeping repo-as-store means the "backend" is optional infrastructure, not a
  hard dependency for publishing.

If you always want the Go service, the migration path is: move `tools/ingest.mjs`
to a Go binary, feed it the same `inbox/` tree from a git checkout, and keep
`docs/content-pipeline.md` as the spec both implementations pass.

## What you never need to touch

For ordinary content — a blog update, a build log, a revision note, a
downloadable sheet, a new project — you write markdown (plus screenshots/assets)
in `inbox/` and run two commands. You never edit `.astro` pages or TypeScript.
The only things that legitimately require frontend changes are:

- a brand-new **namespace** (a new kind of destination),
- new **page structure** (a new section type, new collection schema fields).

## File map

- `tools/ingest.mjs` — the transitional implementation (~500 lines, no dependencies).
- `inbox/README.md` — quick reference for day-to-day use.
- `src/data/projects.ts` — contains the `/* ingest:projects-append */` marker; `projects/add` inserts before it.
- `src/content.config.ts` — collection schemas the pipeline writes against.
- `public/assets/downloads/`, `public/assets/uploads/` — asset destinations.
- `inbox/done/` (git-ignored) — processed source files, kept for reference.
- `inbox/foreign/` (git-ignored) — quarantined foreign content with reasons.
