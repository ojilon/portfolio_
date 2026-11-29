# inbox/ — drop content here

Write or paste content as `.md` / `.txt` files in this folder, then run:

```
pnpm ingest            # dry run — prints the plan, writes nothing
pnpm ingest -- --apply # applies the plan, then `git diff` to review
```

Everything the tool does is deterministic and printed in the plan. If anything
is wrong, fix the file and re-run — nothing is written until the run passes
validation.

## Two ways to use it

### 1. One file per update, addressed with `@target`

```md
@target: blog/practical-starts-before-lab
@action: append            # append (default) | replace | replace-section
@date: 2026-12-01
@draft: false              # flip a draft to published

## What actually happened in the lab

A short paragraph lands at the end of the post.
```

### 2. One big file, blocks addressed with `@to`

```md
@date: 2026-12-01

@to blog/practical-starts-before-lab
@action: append

A paragraph for the blog post.

@to project-notes/wayerpc
@title: Field note from the hotspot test

Renamed the receive queue after a user report.

@to notes/mole-concept
@section: Common misconceptions

Always work in moles before converting to grams.
```

A leading block without `@to` uses the file's top-level `@target`. Blocks with
no destination are reported as errors — they are never guessed.

## Targets

| `@target` / `@to`      | Writes to                                             | Notes |
|------------------------|-------------------------------------------------------|-------|
| `blog/<slug>`          | `src/content/blog/<slug>.md`                          | new posts need `@title`; `excerpt` derived from text unless `@excerpt`; `@tags: a, b` |
| `notes/<slug>`         | `src/content/notes/<slug>.md`                         | new notes need `@title`, `@subject: Biology\|Chemistry`, `@topic`, `@summary` |
| `project-notes/<proj>` | `src/content/project-notes/<proj>-<date>-<title>.md`   | always creates a dated entry; `@title` recommended |
| `resources/<slug>`*    | `public/assets/downloads/…` + `src/content/resources/` | drop the asset here with an optional sidecar |
| `projects/add`         | `src/data/projects.ts` (append)                       | needs `@name`, `@slug`, `@summary`, `@tags`, `@repo`; `@stage: ready\|active\|early\|concept` |

\* Resources: drop an asset (e.g. `revision-sheet.pdf`) plus an optional
`revision-sheet.pdf.md` sidecar carrying `@target`, `@title`, `@description`,
`@type`, `@size`, `@date`. Without a sidecar the listing entry is derived from
the filename. Or use one text file with `@target: resources/<slug>` and
`@file: <asset-name>` pointing at the asset.

## Append vs replace vs section

- `append` (default) — text is added at the end; frontmatter `updated:` is set to `@date` (defaults to today).
- `replace` — the body is replaced wholesale; frontmatter and identity are kept; `updated:` is set.
- `replace-section` — only the markdown section under a heading matching `@section: Some heading` is replaced; use `@section` with the exact heading text (case-insensitive). If the heading does not exist yet, the section is appended.

## Assets

Non-text files (images, PDFs, zips) dropped without a resource sidecar are
copied to `public/assets/uploads/` with a sanitised filename, which you can
reference from content as `/assets/uploads/<name>`.

## Foreign content

Anything whose namespace is not one of the five above is moved to
`inbox/foreign/` with a reason appended at the top — it never reaches the
site. Files that cannot be processed (bad dates, missing required fields,
invalid slugs) fail the whole run **before anything is written**; fix them and
re-run.

## What this is

A transitional pipeline: it edits the repo, you commit. A Go backend is planned
later; the namespaces and directives here are the contract it will keep.
