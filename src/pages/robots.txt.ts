import type { APIRoute } from "astro";

/**
 * Generated robots.txt — emits an absolute sitemap URL derived from the
 * configured site so the file can never drift from astro.config.mjs.
 * Allows everything: draft pages carry `noindex` (which crawlers must be
 * able to fetch to honour it), and the legacy /teaching/journal URLs must
 * stay crawlable so the /blog redirects are followed.
 */
export const GET: APIRoute = ({ site }) => {
  const base = (site?.toString() ?? "https://meetojilongyusuf.yusuf-ojilong.workers.dev").replace(/\/+$/, "");
  const body = [
    "User-agent: *",
    "Allow: /",
    "",
    `Sitemap: ${base}/sitemap-index.xml`,
    "",
  ].join("\n");
  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
};
