import { glob } from "astro/loaders";
import { defineCollection, z } from "astro:content";

const notes = defineCollection({
  loader: glob({ pattern: "**/[^.]*.md", base: "./src/content/notes" }),
  schema: z.object({
    title: z.string(),
    subject: z.enum(["Biology", "Chemistry"]),
    topic: z.string(),
    summary: z.string(),
    updated: z.coerce.date(),
    draft: z.boolean().default(true),
  }),
});

const blog = defineCollection({
  loader: glob({ pattern: "**/[^.]*.md", base: "./src/content/blog" }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    excerpt: z.string(),
    updated: z.coerce.date().optional(),
    tags: z.array(z.string()).default([]),
    draft: z.boolean().default(true),
  }),
});

const resources = defineCollection({
  loader: glob({ pattern: "**/[^.]*.md", base: "./src/content/resources" }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    /* Path under /assets/downloads/ — the file people save. */
    file: z.string().regex(/^\/assets\/downloads\//, "resources must point into /assets/downloads/"),
    type: z.string().default("File"),
    size: z.string().optional(),
    date: z.coerce.date(),
  }),
});

const projectNotes = defineCollection({
  loader: glob({ pattern: "**/[^.]*.md", base: "./src/content/project-notes" }),
  schema: z.object({
    title: z.string(),
    /* Slug from src/data/projects.ts — which project this note belongs to. */
    project: z.string(),
    date: z.coerce.date(),
    draft: z.boolean().default(false),
  }),
});

export const collections = { notes, blog, resources, projectNotes };
