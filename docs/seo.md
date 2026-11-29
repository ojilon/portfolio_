# SEO playbook — getting the site found

Status of the technical foundations after the 2026-11-29 pass, and the moves
that need your hands (DNS/dashboard) rather than the codebase.

## What is done (in the code)

| Item | State |
|------|-------|
| Canonical URLs | Absolute, production host, every page (`BaseLayout` via `src/utils/site.ts`) |
| `robots.txt` | Generated at build (`src/pages/robots.txt.ts`): `Allow: /` + absolute `Sitemap:` URL. Never disallows — drafts carry `noindex` so crawlers must fetch to see it, and legacy `/teaching/journal/*` must stay crawlable for the `/blog` redirects |
| `sitemap.xml` | `@astrojs/sitemap` → `/sitemap-index.xml`; drafts excluded; legacy journal redirects excluded; root included once (no duplicate `customPages`) |
| `noindex` | Only on drafts and 404 — **not** on the production hostname's real pages |
| Open Graph / Twitter | Per-page canonical, `og:site_name`, `og:locale` (`en_UG`), image, and `twitter:site` (`@OJI_OJI_00`) |
| Article metadata | Blog posts + revision notes: `og:type=article`, `article:published_time`, `article:modified_time`; blog posts get `Article` JSON-LD with real dates |
| Structured data | Home: `@graph` = `Person` + `WebSite` (`en-UG`). Projects: `SoftwareSourceCode`. Notes: `Article` |
| Keywords meta | Present (Bing/DDG honour it; Google ignores it harmlessly) |
| Titles & descriptions | Enriched with *Biology, Chemistry, revision, education technology, Uganda, Kyambogo* — natural language, no stuffing; every page unique |

## What you need to do (dashboard / hands-on)

### 1. Attach a custom domain (your point 1)

`workers.dev` subdomains read as hobby projects to crawlers and to humans;
Cloudflare itself steers production Workers to routes/custom domains.

1. Buy/register a domain (Cloudflare Registrar is at-cost) or use an existing one.
2. **Add the domain to Cloudflare as a zone** (Change nameservers to Cloudflare if it isn't already) — needed for Crawler Hints and nicer analytics.
3. Workers → `meetojilongyusuf` → **Settings → Domains & Routes → Add**: `ojilongyusuf.com` (or `www.ojilongyusuf.com`) + optionally a second route.
4. In the **build settings** of the Worker, set env var `SITE_URL=https://ojilongyusuf.com` — then `astro.config.mjs`, `robots.txt`, the sitemap and all canonicals point at the real domain automatically. Ping me (or edit `astro.config.mjs`'s fallback) and I'll flip the hard-coded fallback too.
5. Keep `meetojilongyusuf.yusuf-ojilong.workers.dev` attached or let it redirect — either is fine; canonicals already point at `SITE_URL`.

### 2. Search Console + Bing (your point 3)

1. **Google Search Console** → add property → **URL prefix**: `https://ojilongyusuf.com` (or Domain property if the zone is on Cloudflare — DNS verification is easiest there).
2. Submit `https://ojilongyusuf.com/sitemap-index.xml` under **Sitemaps**.
3. Use **URL Inspection → Request indexing** on: home, `/teaching`, `/blog`, `/projects`, `/projects/wayerpc`, `/resources`, and your mole-concept note once published.
4. **Bing Webmaster Tools** → import from GSC (30 seconds) or verify directly; submit the same sitemap. DuckDuckGo rides on Bing + its own crawl.

### 3. Crawler Hints (your point 4)

Requires a zone, which is why it waits on the domain:
**Web Traffic → Crawler Hints → Enable**. Cloudflare then pings participating
search engines the moment you deploy with content changes — perfect for a
weekly blog post and revision-sheet drops.

### 4. Analytics & hygiene

- Cloudflare Web Analytics (free, privacy-friendly, no cookies) — one toggle in the Worker/zone. Optional but worth it.
- Set `rel="me"` links (GitHub → site) — already covered via `sameAs` in JSON-LD; also add the site URL to your GitHub profile and WayerPC README — **backlinks are the ranking lever you fully control**.
- GitHub README of WayerPC linking to `…/projects/wayerpc/` would be the strongest single backlink you can create.

## Content & keyword strategy (biology / chemistry / technology / education / Uganda)

Search engines rank pages, and new pages need their own words — the pipeline makes this cheap, so cadence is the lever:

- **Target queries, not topics.** Write one post per real search intent, e.g.:
  - "how to teach the mole concept" / "mole concept revision sheet pdf"
  - "photosynthesis diagram for students"
  - "biology revision notes Uganda S4" / "chemistry revision Uganda"
  - "teacher trainee teaching practice reflection"
  - "WayerPC – copy files phone to pc without cable" (your niche!)
- **One idea per page, ~700+ words**, with the query phrase in the `<title>` (frontmatter `title`), in `excerpt` (→ meta description), in a heading, and in the URL slug (`blog/teaching-the-mole-concept`).
- **Interlink deliberately**: every post should link to the matching revision note (`/teaching/notes/mole-concept`) and to a resource (`/resources`). Three internal links per post.
- **Use the pipeline**: drop `@to blog/<slug>` blocks with `@draft: false` when ready — a weekly cadence compounds, and `updated` stamps keep posts fresh in results.
- **Ugandan/local specificity** ("Kyambogo", "UNEB", "S4 chemistry", "Uganda Certificate of Education") is a differentiator almost nobody competes on — own it honestly.
- Turn the **revision notes into the magnet**: each published note + matching PDF on `/resources` is a page with exactly the query text a student searches at 10pm before an exam.
- Don't chase head terms ("biology"); win long-tails first. Ignore "meta keywords" tricks beyond what's in place — Google ignores them.

## Rules to keep

- **Never noindex production pages** by accident — drafts only. If you flip a draft with `@draft: false` via the pipeline, remove any `noindex` expectations.
- Keep canonical host == sitemap host == Search Console property host. One domain, one truth.
- `SITE_URL` must be set in the Cloudflare build environment; leaving it unset falls back to the workers.dev host (not example.com — fixed 2026-11-29).
- After switching to the custom domain: re-submit the sitemap in GSC and keep the old host redirecting (or 404ing with its canonicals pointing at the new domain — they do already via `SITE_URL`).
