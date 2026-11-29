/**
 * Single source of truth for the absolute site URL.
 * Resolved at build time from the configured `site` (astro.config.mjs),
 * which reads SITE_URL with the production fallback baked in there.
 */
const fallback = "https://meetojilongyusuf.yusuf-ojilong.workers.dev";
export const siteBase = (import.meta.env.SITE ?? fallback).replace(/\/+$/, "");
/** Absolute URL for a path (accepts "/about", "about"). */
export const absUrl = (path: string) => new URL(path.replace(/^\/+/, "/"), `${siteBase}/`).toString();
