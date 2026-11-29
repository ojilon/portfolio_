#!/usr/bin/env node
/**
 * Content inbox ingest.
 *
 * Drop files into `inbox/` and run `pnpm ingest` (dry-run plan) or
 * `pnpm ingest -- --apply` (verify-then-write). See docs/content-pipeline.md.
 *
 * Namespaces (@target / @to):
 *   blog/<slug>             src/content/blog/<slug>.md
 *   notes/<slug>            src/content/notes/<slug>.md
 *   project-notes/<project> src/content/project-notes/<project>-<date>-<slug>.md
 *   resources/<slug>        public/assets/downloads/<file> + src/content/resources/<slug>.md
 *   projects/add            appends a Project object to src/data/projects.ts
 *
 * Actions: append (default) | replace | replace-section (needs @section)
 * Unknown namespaces go to inbox/foreign/ and never reach the site.
 */
import {
  existsSync, readFileSync, writeFileSync, mkdirSync, renameSync, copyFileSync, statSync, readdirSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const INBOX = path.join(ROOT, "inbox");
const APPLY = process.argv.includes("--apply");
const TODAY = new Date().toISOString().slice(0, 10);

const TEXT_EXT = new Set([".md", ".txt"]);
const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,80}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const KNOWN_NS = new Set(["blog", "notes", "project-notes", "resources", "projects"]);

const log = (msg) => console.log(msg);
const plan = [];
const problems = [];
const addOp = (description, run) => plan.push({ description, run });
const fail = (file, reason) => problems.push(`${file}: ${reason}`);

/* ---------- helpers ---------- */

const sanitizeName = (name) =>
  name.toLowerCase().replaceAll(/[^a-z0-9.-]+/g, "-").replaceAll(/-{2,}/g, "-").replaceAll(/^-+|-+$/g, "");

const slugifyTitle = (title) =>
  sanitizeName(String(title).toLowerCase().replaceAll(/[^a-z0-9]+/g, "-").replaceAll(/-{2,}/g, "-").replaceAll(/^-+|-+$/g, "")).slice(0, 60) || "untitled";

const titleFromSlug = (slug) => slug.split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");

const fmtSize = (bytes) => bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;

const typeFromExt = (ext) => ({
  ".pdf": "PDF", ".zip": "Archive", ".gz": "Archive", ".tar": "Archive", ".7z": "Archive",
  ".png": "Image", ".jpg": "Image", ".jpeg": "Image", ".gif": "Image", ".webp": "Image", ".svg": "Vector",
  ".doc": "Document", ".docx": "Document", ".odt": "Document", ".ppt": "Slides", ".pptx": "Slides", ".odp": "Slides",
  ".xls": "Spreadsheet", ".xlsx": "Spreadsheet", ".csv": "Spreadsheet", ".txt": "Text", ".md": "Text",
  ".mp4": "Video", ".webm": "Video", ".mp3": "Audio", ".pdf": "PDF",
}[ext.toLowerCase()] ?? "File");

/** Flat YAML-subset frontmatter for entries this tool writes/reads. */
function parseFrontmatter(source) {
  const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!match) return { frontmatter: {}, body: source };
  const frontmatter = {};
  for (const rawLine of match[1].split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const m = line.match(/^([A-Za-z_][\w-]*):\s*(.*)$/);
    if (!m) continue;
    let [, key, value] = m;
    value = value.trim();
    if (value === "true" || value === "false") frontmatter[key] = value === "true";
    else if (value.startsWith("[") && value.endsWith("]")) frontmatter[key] = value.slice(1, -1).split(",").map((t) => t.trim()).filter(Boolean);
    else frontmatter[key] = value.replace(/^["']|["']$/g, "");
  }
  return { frontmatter, body: source.slice(match[0].length) };
}

const yamlString = (raw) => `"${String(raw).replaceAll("\\", "\\\\").replaceAll('"', '\\"')}"`;

const yamlValue = (v) => {
  if (typeof v === "boolean") return String(v);
  if (Array.isArray(v)) return `[${v.map(yamlString).join(", ")}]`;
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  return yamlString(v);
};

function stringifyFrontmatter(frontmatter) {
  const order = ["title", "project", "subject", "topic", "summary", "date", "updated", "excerpt", "tags", "description", "file", "type", "size", "draft"];
  const keys = [...order.filter((k) => k in frontmatter), ...Object.keys(frontmatter).filter((k) => !order.includes(k))];
  return `---\n${keys.map((k) => `${k}: ${yamlValue(frontmatter[k])}`).join("\n")}\n---\n`;
}

/** Parse leading @directives (or a leading flat YAML --- block) into directives. Returns { directives, body, hasDirectives }. */
function parseDirectives(source) {
  const text = source.replace(/^﻿/, "").replace(/\r\n/g, "\n");
  if (text.startsWith("---")) {
    const { frontmatter, body } = parseFrontmatter(text);
    const directives = {};
    for (const [k, v] of Object.entries(frontmatter)) directives[k] = v;
    return { directives, body, hasDirectives: Object.keys(directives).length > 0 };
  }
  const lines = text.split("\n");
  const directives = {};
  let i = 0;
  while (i < lines.length) {
    const m = lines[i].match(/^@([A-Za-z][\w-]*):\s*(.*)$/);
    if (!m) break;
    directives[m[1].toLowerCase()] = m[2].trim();
    i += 1;
  }
  return { directives, body: lines.slice(i).join("\n").replace(/^\n+/, ""), hasDirectives: i > 0 };
}

function validDate(d) {
  if (!DATE_RE.test(d)) return false;
  const date = new Date(`${d}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === d;
}

function splitBlocks(body) {
  const lines = body.split("\n");
  const blocks = [];
  let current = null;
  for (const line of lines) {
    const m = line.match(/^@to\s+(\S+)\s*$/);
    if (m) {
      if (current) blocks.push(current);
      current = { target: m[1], lines: [] };
    } else if (current) {
      current.lines.push(line);
    } else {
      // Preamble before the first @to — kept as its own unnamed chunk.
      if (!blocks.length || blocks[blocks.length - 1].target !== null) blocks.push({ target: null, lines: [] });
      blocks[blocks.length - 1].lines.push(line);
    }
  }
  if (current) blocks.push(current);
  return blocks.map((b) => {
    const raw = b.lines.join("\n");
    const parsed = parseDirectives(raw);
    return { target: b.target, directives: parsed.directives, body: parsed.body.trim() };
  });
}

function readMarkdownTarget(relPath) {
  const abs = path.join(ROOT, relPath);
  if (!existsSync(abs)) return null;
  return { abs, ...parseFrontmatter(readFileSync(abs, "utf8")) };
}

/** Replace the markdown section whose heading matches `section` (case-insensitive). */
function replaceSection(body, section, next) {
  const lines = body.split("\n");
  const headingRe = /^(#{1,6})\s+(.*)$/;
  let start = -1, level = 0;
  for (let i = 0; i < lines.length; i += 1) {
    const m = lines[i].match(headingRe);
    if (m && m[2].trim().toLowerCase() === section.trim().toLowerCase()) { start = i; level = m[1].length; break; }
  }
  if (start === -1) return { body: `${body.trimEnd()}\n\n## ${section}\n\n${next}`, replaced: false };
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i += 1) {
    const m = lines[i].match(headingRe);
    if (m && m[1].length <= level) { end = i; break; }
  }
  const merged = [...lines.slice(0, start + 1), "", ...next.split("\n"), "", ...lines.slice(end)].join("\n").replace(/\n{3,}/g, "\n\n");
  return { body: merged, replaced: true };
}

/* ---------- namespace handlers — each returns ops via addOp, or records problems ---------- */

function applyToMarkdownEntry({ file, relPath, directives, body, kind }) {
  const action = (directives.action ?? (directives.section ? "replace-section" : "append")).toLowerCase();
  const date = directives.date ?? TODAY;
  if (!validDate(date)) return fail(file, `@date "${date}" is not a valid YYYY-MM-DD date`);
  if (!["append", "replace", "replace-section"].includes(action)) return fail(file, `@action "${action}" — use append, replace or replace-section`);
  if (action === "replace-section" && !directives.section) return fail(file, "@action: replace-section needs @section: <heading text>");
  if (!body) return fail(file, "empty body — nothing to write");

  const existing = readMarkdownTarget(relPath);

  if (kind === "blog") {
    if (!existing) {
      if (!directives.title) return fail(file, "creating a blog post needs @title");
      const fm = { title: directives.title, date, excerpt: directives.excerpt ?? body.replace(/\s+/g, " ").slice(0, 140), draft: directives.draft === "true" };
      if (directives.tags) fm.tags = directives.tags.split(",").map((t) => t.trim()).filter(Boolean);
      addOp(`create ${relPath} (new blog post, ${action})`, () => {
        mkdirSync(path.dirname(path.join(ROOT, relPath)), { recursive: true });
        writeFileSync(path.join(ROOT, relPath), stringifyFrontmatter(fm) + "\n" + body.trim() + "\n");
      });
      return;
    }
    const frontmatter = { ...existing.frontmatter, updated: date };
    if (directives.draft === "true" || directives.draft === "false") frontmatter.draft = directives.draft === "true";
    let nextBody = existing.body;
    if (action === "append") nextBody = `${existing.body.trimEnd()}\n\n${body.trim()}\n`;
    else if (action === "replace") nextBody = `${body.trim()}\n`;
    else {
      const r = replaceSection(existing.body, directives.section, body.trim());
      nextBody = r.body.trimEnd() + "\n";
      if (!r.replaced) log(`  note: section "${directives.section}" not found in ${relPath} — appended as a new section`);
    }
    if (existing.frontmatter.draft === true && frontmatter.draft === true && action === "append") {
      log(`  note: ${relPath} is draft:true — pass @draft: false to publish it`);
    }
    addOp(`${action} ${relPath}`, () => writeFileSync(existing.abs, stringifyFrontmatter(frontmatter) + "\n" + nextBody.trimStart()));
    return;
  }

  if (kind === "notes") {
    if (!existing) {
      const title = directives.title;
      const subject = directives.subject;
      const topic = directives.topic;
      const summary = directives.summary;
      if (!title) return fail(file, "creating a note needs @title");
      if (!["Biology", "Chemistry"].includes(subject)) return fail(file, "creating a note needs @subject: Biology or Chemistry");
      if (!topic) return fail(file, "creating a note needs @topic");
      if (!summary) return fail(file, "creating a note needs @summary");
      const fm = { title, subject, topic, summary, updated: date, draft: directives.draft === "true" };
      addOp(`create ${relPath} (new note, ${action})`, () => {
        mkdirSync(path.dirname(path.join(ROOT, relPath)), { recursive: true });
        writeFileSync(path.join(ROOT, relPath), stringifyFrontmatter(fm) + "\n" + body.trim() + "\n");
      });
      return;
    }
    const frontmatter = { ...existing.frontmatter, updated: date };
    if (directives.draft === "true" || directives.draft === "false") frontmatter.draft = directives.draft === "true";
    let nextBody = existing.body;
    if (action === "append") nextBody = `${existing.body.trimEnd()}\n\n${body.trim()}\n`;
    else if (action === "replace") nextBody = `${body.trim()}\n`;
    else {
      const r = replaceSection(existing.body, directives.section, body.trim());
      nextBody = r.body.trimEnd() + "\n";
      if (!r.replaced) log(`  note: section "${directives.section}" not found in ${relPath} — appended as a new section`);
    }
    if (existing.frontmatter.draft === true && frontmatter.draft === true && action === "append") {
      log(`  note: ${relPath} is draft:true — pass @draft: false to publish it`);
    }
    addOp(`${action} ${relPath}`, () => writeFileSync(existing.abs, stringifyFrontmatter(frontmatter) + "\n" + nextBody.trimStart()));
    return;
  }

  fail(file, `internal: unknown markdown kind ${kind}`);
}

function projectNoteRelPath(projectSlug, date, title) {
  return `src/content/project-notes/${projectSlug}-${date}-${slugifyTitle(title)}.md`;
}

function loadProjectSlugs() {
  const source = readFileSync(path.join(ROOT, "src/data/projects.ts"), "utf8");
  return [...source.matchAll(/slug:\s*"([^"]+)"/g)].map((m) => m[1]);
}

function processProjectNote({ file, directives, body }) {
  const project = directives.target.split("/")[1];
  const slugs = loadProjectSlugs();
  if (!slugs.includes(project)) return fail(file, `unknown project "${project}" — known: ${slugs.join(", ")}`);
  const date = directives.date ?? TODAY;
  if (!validDate(date)) return fail(file, `@date "${date}" is not a valid YYYY-MM-DD date`);
  if (!body) return fail(file, "empty body — nothing to write");
  const title = directives.title ?? `Log — ${date}`;
  const rel = projectNoteRelPath(project, date, title);
  const finalRel = uniquePath(rel);
  const fm = { title, project, date, draft: directives.draft === "true" };
  addOp(`create ${finalRel} (build log for ${project})`, () => {
    mkdirSync(path.dirname(path.join(ROOT, finalRel)), { recursive: true });
    writeFileSync(path.join(ROOT, finalRel), stringifyFrontmatter(fm) + "\n" + body.trim() + "\n");
  });
}

function uniquePath(rel) {
  const abs = path.join(ROOT, rel);
  if (!existsSync(abs)) return rel;
  const ext = path.extname(rel);
  const stem = rel.slice(0, rel.length - ext.length);
  for (let i = 2; ; i += 1) {
    const candidate = `${stem}-${i}${ext}`;
    if (!existsSync(path.join(ROOT, candidate))) return candidate;
  }
}

function processResources({ file, sidecar, directives, body, files }) {
  const slug = sanitizeName(directives.slug ?? slugifyTitle(path.basename(file, path.extname(file))));
  if (!SLUG_RE.test(slug)) return fail(file, `resource slug "${slug}" is invalid`);
  const date = directives.date ?? TODAY;
  if (!validDate(date)) return fail(file, `@date "${date}" is not a valid YYYY-MM-DD date`);

  const isAsset = !TEXT_EXT.has(path.extname(file).toLowerCase());
  let assetPath = file;
  let description = body;
  if (isAsset) {
    // Binary resource with optional sidecar (<file>.md/.txt) carrying metadata + description.
    const meta = sidecar ? parseDirectives(readFileSync(sidecar, "utf8")) : { directives: {}, body: "" };
    directives = { ...directives, ...meta.directives };
    description = meta.body.trim();
    if (sidecar) addOp(`consume sidecar ${path.basename(sidecar)}`, () => moveTo(path.join(INBOX, "done", "sidecar-" + path.basename(sidecar)), sidecar));
  } else if (directives.file) {
    const named = files.find((f) => path.basename(f) === directives.file);
    if (!named) return fail(file, `@file "${directives.file}" not found in inbox/`);
    assetPath = named;
    description = body;
  } else {
    return fail(file, "resources target from a text file needs @file: <dropped asset name>, or drop the asset itself with an optional .md sidecar");
  }

  const base = sanitizeName(path.basename(assetPath));
  const downloadsRel = `public/assets/downloads/${base}`;
  const title = directives.title ?? titleFromSlug(slug);
  const desc = directives.description ?? (description ? description.replace(/\s+/g, " ").slice(0, 180) : title);
  const bytes = statSync(assetPath).size;
  const fm = {
    title,
    description: desc,
    file: `/assets/downloads/${base}`,
    type: directives.type ?? typeFromExt(path.extname(assetPath)),
    size: directives.size ?? fmtSize(bytes),
    date,
  };
  const mdRel = uniquePath(`src/content/resources/${slug}.md`);
  addOp(`copy resource ${path.basename(assetPath)} → ${downloadsRel}`, () => {
    mkdirSync(path.join(ROOT, "public/assets/downloads"), { recursive: true });
    copyFileSync(assetPath, path.join(ROOT, downloadsRel));
  });
  addOp(`create ${mdRel} (resource listing)`, () => {
    mkdirSync(path.join(ROOT, "src/content/resources"), { recursive: true });
    writeFileSync(path.join(ROOT, mdRel), stringifyFrontmatter(fm) + (description ? `\n${description.trim()}\n` : "\n"));
  });
}

function processProjectsAdd({ file, directives }) {
  const slug = sanitizeName(directives.slug ?? slugifyTitle(directives.name ?? ""));
  if (!SLUG_RE.test(slug)) return fail(file, "projects/add needs a @slug (or a @name it can derive one from) matching a-z0-9-");
  if (!directives.name) return fail(file, "projects/add needs @name");
  if (!directives.summary) return fail(file, "projects/add needs @summary");
  if (!directives.repo) return fail(file, "projects/add needs @repo (full repo URL)");
  const stage = (directives.stage ?? "early").toLowerCase();
  if (!["ready", "active", "early", "concept"].includes(stage)) return fail(file, `@stage "${stage}" — use ready, active, early or concept`);
  const tags = (directives.tags ?? "").split(",").map((t) => t.trim()).filter(Boolean);
  if (tags.length === 0) return fail(file, "projects/add needs @tags (comma separated)");
  const date = directives.date ?? TODAY;
  if (!validDate(date)) return fail(file, `@date "${date}" is not a valid YYYY-MM-DD date`);
  const previewKind = (directives.previewkind ?? "code").toLowerCase();
  if (!["phone-pc", "browser", "terminal", "code", "shortcut"].includes(previewKind)) return fail(file, `@previewKind "${previewKind}" — use phone-pc, browser, terminal, code or shortcut`);
  const tone = (directives.tone ?? "sage").toLowerCase();
  if (!["sage", "sand", "lavender"].includes(tone)) return fail(file, `@tone "${tone}" — use sage, sand or lavender`);
  const tagsList = tags.map((t) => `"${t.replaceAll('"', '\\"')}"`).join(", ");
  const reasonParts = (directives.reasontitle ?? "Taking shape.|Learning in public.").split("|");
  const reasonA = (reasonParts[0] ?? "Taking shape.").trim().replaceAll('"', '\\"');
  const reasonB = (reasonParts[1] ?? "Learning in public.").trim().replaceAll('"', '\\"');
  const entry = [
    "  {",
    `    slug: "${slug}",`,
    `    name: "${directives.name.replaceAll('"', '\\"')}",`,
    `    summary: "${directives.summary.replaceAll('"', '\\"')}",`,
    `    tags: [${tagsList}],`,
    `    stage: "${stage}",`,
    directives.stagenote ? `    stageNote: "${directives.stagenote.replaceAll('"', '\\"')}",` : null,
    `    previewKind: "${previewKind}",`,
    `    tone: "${tone}",`,
    directives.screenshot ? `    screenshot: "${directives.screenshot}",` : null,
    directives.docs ? `    docsUrl: "${directives.docs}",` : null,
    `    repoUrl: "${directives.repo}",`,
    `    reasonTitle: ["${reasonA}", "${reasonB}"],`,
    `    reasonBody: ["${directives.summary.replaceAll('"', '\\"')}", "Added via the content inbox — refine this copy in src/data/projects.ts."],`,
    "    updated: \"" + date + "\",",
    "  },",
    "  /* ingest:projects-append */",
  ].filter(Boolean).join("\n");

  const projectsAbs = path.join(ROOT, "src/data/projects.ts");
  const source = readFileSync(projectsAbs, "utf8");
  if (source.includes(`slug: "${slug}"`)) return fail(file, `a project with slug "${slug}" already exists`);
  const marker = "  /* ingest:projects-append */";
  if (!source.includes(marker)) return fail(file, "src/data/projects.ts is missing the /* ingest:projects-append */ marker");
  addOp(`append project "${slug}" to src/data/projects.ts`, () => {
    writeFileSync(projectsAbs, source.replace(marker, entry));
  });
}

function moveTo(rel, fromAbs) {
  const dest = path.isAbsolute(rel) ? rel : path.join(ROOT, rel);
  mkdirSync(path.dirname(dest), { recursive: true });
  renameSync(fromAbs, dest);
}

/* ---------- main ---------- */

mkdirSync(INBOX, { recursive: true });
const files = readdirSync(INBOX)
  .filter((f) => !f.startsWith(".") && statSync(path.join(INBOX, f)).isFile() && f !== "README.md")
  .sort();

if (files.length === 0) {
  log("inbox/ is empty — nothing to do. Drop content files (.md/.txt) or assets, then re-run.");
  process.exit(0);
}

const abs = (name) => path.join(INBOX, name);
const isText = (name) => TEXT_EXT.has(path.extname(name).toLowerCase());
const binaryFiles = files.filter((f) => !isText(f));
const textFiles = files.filter(isText);

// First pass: pair each binary with a sibling .md/.txt sidecar (or a @file manifest).
const consumed = new Set(); // files consumed together with something else
const resourcesManifests = new Set(); // text files whose leading @target is resources/
for (const name of textFiles) {
  const parsed = parseDirectives(readFileSync(abs(name), "utf8"));
  if (String(parsed.directives.target ?? "").startsWith("resources/") && parsed.directives.file) {
    resourcesManifests.add(name);
    if (files.includes(parsed.directives.file)) consumed.add(parsed.directives.file);
  }
}
for (const name of binaryFiles) {
  const sidecar = [`${name}.md`, `${name}.txt`].find((cand) => files.includes(cand));
  if (sidecar) {
    const meta = parseDirectives(readFileSync(abs(sidecar), "utf8"));
    const target = String(meta.directives.target ?? "");
    if (!target || target.startsWith("resources/")) consumed.add(sidecar); // consumed with its asset
  }
}

for (const name of files) {
  const file = `inbox/${name}`;
  if (consumed.has(name)) continue;

  if (!isText(name)) {
    const sidecar = [`${name}.md`, `${name}.txt`].find((cand) => files.includes(cand) && consumed.has(cand));
    if (sidecar) {
      const sidecarAbs = abs(sidecar);
      const meta = parseDirectives(readFileSync(sidecarAbs, "utf8"));
      processResources({ file: abs(name), sidecar: sidecarAbs, directives: meta.directives, body: meta.body, files: files.map(abs) });
      addOp(`move ${name} → inbox/done/`, () => moveTo(path.join(INBOX, "done", name), abs(name)));
    } else {
      addOp(`copy asset ${name} → public/assets/uploads/`, () => {
        mkdirSync(path.join(ROOT, "public/assets/uploads"), { recursive: true });
        copyFileSync(abs(name), path.join(ROOT, "public/assets/uploads", sanitizeName(name)));
      });
      addOp(`move ${name} → inbox/done/`, () => moveTo(path.join(INBOX, "done", name), abs(name)));
    }
    continue;
  }

  const parsed = parseDirectives(readFileSync(abs(name), "utf8"));
  const body = parsed.body.trim();
  const blocks = splitBlocks(body);

  if (resourcesManifests.has(name)) {
    processResources({ file: abs(name), sidecar: null, directives: parsed.directives, body, files: files.map(abs) });
    if (parsed.directives.file && existsSync(abs(parsed.directives.file))) {
      addOp(`move ${parsed.directives.file} → inbox/done/`, () => moveTo(path.join(INBOX, "done", parsed.directives.file), abs(parsed.directives.file)));
    }
    addOp(`move ${name} → inbox/done/`, () => moveTo(path.join(INBOX, "done", name), abs(name)));
    continue;
  }

  const routed = [];
  if (blocks.length && blocks[0].target === null && blocks[0].body) {
    if (parsed.directives.target) routed.push({ target: parsed.directives.target, directives: parsed.directives, body: blocks[0].body });
    else log(`  note: preamble text before the first @to in ${name} has no @target — skipped`);
    blocks.shift();
  }
  for (const block of blocks) {
    if (block.target) routed.push({ target: block.target, directives: { ...parsed.directives, ...block.directives }, body: block.body });
  }
  if (routed.length === 0 && body) routed.push({ target: parsed.directives.target ?? null, directives: parsed.directives, body });
  if (routed.length === 0 && !body) {
    const t = String(parsed.directives.target ?? "");
    if (t.startsWith("projects/")) routed.push({ target: t, directives: parsed.directives, body: "" });
    else fail(file, "empty file — nothing to route");
  }

  for (const item of routed) {
    const target = item.target;
    if (!target) { fail(file, "a content block has no destination — add @target at the top or @to before the block"); continue; }
    const [ns, ...rest] = target.split("/");
    const slug = sanitizeName(rest.join("/"));
    if (!KNOWN_NS.has(ns)) {
      addOp(`FOREIGN ${name} → inbox/foreign/ (unknown namespace "${ns}")`, () => {
        mkdirSync(path.join(INBOX, "foreign"), { recursive: true });
        writeFileSync(path.join(INBOX, "foreign", `${Date.now()}-${name}`), `Reason: unknown namespace "${ns}" in @target/@to.\n\n${readFileSync(abs(name), "utf8")}`);
      });
      continue;
    }
    if (ns === "blog" || ns === "notes") {
      if (!SLUG_RE.test(slug)) { fail(file, `invalid slug "${slug}" in @target/@to — use lowercase a-z0-9-`); continue; }
      applyToMarkdownEntry({ file, relPath: `src/content/${ns}/${slug}.md`, directives: { ...item.directives, slug }, body: item.body, kind: ns });
    } else if (ns === "project-notes") {
      processProjectNote({ file, directives: { ...item.directives, target }, body: item.body });
    } else if (ns === "projects") {
      if ((rest[0] ?? "") === "add") processProjectsAdd({ file, directives: item.directives });
      else fail(file, `@target projects/${rest.join("/")} — did you mean projects/add?`);
    } else if (ns === "resources") {
      fail(file, `inline @to resources/${slug} is not supported — put resource drops in their own file with @file:`);
    }
  }
  // Always archive the source after routing — foreign copies keep the content in inbox/foreign/.
  addOp(`move ${name} → inbox/done/`, () => moveTo(path.join(INBOX, "done", name), abs(name)));
}

if (problems.length) {
  log("\nCannot proceed — fix these problems first (no files were written):\n");
  for (const p of problems) log(`  ✗ ${p}`);
  process.exit(1);
}

if (!APPLY) {
  log(`Dry run — ${plan.length} operation(s) would run. Re-run with --apply to execute:\n`);
  for (const op of plan) log(`  · ${op.description}`);
  log(`\nApply with: pnpm ingest -- --apply`);
  process.exit(0);
}

for (const op of plan) {
  op.run();
  log(`  ✓ ${op.description}`);
}
log(`\nApplied ${plan.length} operation(s). Review with git diff, then commit.`);
