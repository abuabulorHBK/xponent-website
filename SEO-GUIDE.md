# On-page SEO guide for XPONENT

This guide is tailored to XPONENT's current static, single-page website. Its aim is to help new listeners find the artist and move from discovery to listening, without sacrificing the site's distinct visual identity or publishing unverified claims.

## Current setup

The site currently has:

- One canonical public URL: `https://xponentmusic.com/`
- Section navigation and track deep links implemented as URL fragments, such as `#music/close-your-eyes`
- A descriptive page title and meta description in `index.html`
- Open Graph and Twitter Card metadata
- `MusicGroup` structured data with artist profiles and catalogue entries
- A `robots.txt` file that allows crawling and points to `sitemap.xml`
- A sitemap containing the canonical homepage
- One main page heading and semantic section headings

Fragments are useful for navigation and sharing, but they are not separate indexable pages. Keep the homepage as the sole sitemap entry unless real, separately addressable pages are added.

## Priorities for this site

1. **Make the artist and music clear.** Use XPONENT's name, accurate genre descriptions, and current release information naturally in visible copy, the page title, and the description.
2. **Give listeners a clear next step.** Keep the latest release and catalogue actions easy to find. Search visibility is useful when it leads to listening and engaged fans, not just visits.
3. **Keep the archive experience fast and usable.** Preserve the 3D identity, while loading below-the-fold imagery lazily, loading video previews only on intent, and deferring nonessential visual work where practical.
4. **Keep claims current and sourced.** Use artist/team-confirmed facts for biography and release details. Treat listener locations, audience descriptions, and reach statistics as analytics snapshots; update or omit them when they are no longer current.

## Homepage checklist

### Title and description

- Write a distinctive title for the homepage; state XPONENT and the page's main purpose.
- Write a concise, accurate meta description that names the music context and invites a real next action.
- Make the title and description genuinely useful to people. Search engines may rewrite or truncate snippets, so do not rely on a fixed character limit.
- Keep the HTML title, visible hero message, Open Graph title, and Twitter title consistent.
- Revisit the description when the campaign focus changes. “Close Your Eyes” is the current focus according to the artist's team.

### Visible copy and headings

- Keep one clear `<h1>` for the main artist/website proposition.
- Use headings in a logical order for music, visuals, artist information, and contact sections.
- Write useful, original copy about the music and artist. Do not repeat genre phrases unnaturally or add claims solely for search.
- Use clear link text such as “Play Close Your Eyes” or “Explore the catalogue.”
- Do not put essential information only in animation, images, canvas output, or hover states.

### Images, video, and performance

- Give meaningful images concise alt text; use empty alt text for purely decorative images.
- Use descriptive filenames and compress artwork at appropriate dimensions and formats.
- Lazy-load below-the-fold images and decode them asynchronously where supported. Do not lazy-load the main above-the-fold/LCP image.
- Keep video previews out of automatic downloads; load them only when a visitor chooses to preview or play.
- Test mobile layout, keyboard access, reduced-motion behavior, and WebGL fallbacks.
- Measure Core Web Vitals on the deployed site, especially on mobile. Do not assume that a visual animation is free simply because it is GPU-rendered.

### Social sharing

- Keep `og:title`, `og:description`, `og:url`, and `og:image` accurate and consistent with the homepage.
- Use an intentional share image with good contrast and a crop that works in common social preview cards.
- Preview the page using social platform debugging tools after metadata or image changes.
- Keep the canonical URL on the root homepage; do not make fragment variants canonical pages.

### Structured data

- Keep the artist entity, official profile URLs, email, and recording details accurate.
- Use only supported schema properties and valid JSON-LD. Validate syntax locally and use Google's Rich Results Test or Schema Markup Validator after deployment.
- Include exact release dates only when confirmed. Do not turn a year-only or unverified date into a full date.
- Structured data must agree with visible page content; it is not a place to add hidden promotional claims.

### Crawling and indexing

- Keep `robots.txt` available at the site root and confirm it does not block public pages or assets needed to render them.
- Keep `sitemap.xml` available at the root and submit it in Google Search Console after deployment.
- The current one-page sitemap should list the homepage only. Do not add `#music/...` fragment URLs as separate sitemap entries.
- Keep unreleased music out of the public catalogue, visible copy, structured data, and sitemap. Add it only after the artist confirms it is released.
- If adding a standalone release, press, or artist page, give it a stable URL, unique title and description, a self-referencing canonical, useful visible content, and appropriate structured data before adding it to the sitemap.

## Release metadata workflow

Before promoting a release on the site:

1. Confirm the title, artist/feature credits, release date, artwork, and streaming links with the artist/team.
2. Update the visible catalogue, structured data, share copy, and any campaign messages together.
3. Check that the release is described in language that matches the actual track.
4. Test its in-page deep link and listening action; keep the homepage as the canonical URL unless a standalone page is intentionally created.
5. After publishing, verify the live page and request recrawling in Search Console if a material change needs prompt re-indexing.

Do not reuse outdated or conflicting profile copy as a source of truth. In particular, keep the confirmed birthplace and current release consistent with the shared artist context.

## Measurement

Review monthly in Google Search Console:

- Indexed status and crawl errors for the canonical homepage
- Search queries, impressions, clicks, and click-through rate
- Branded versus non-branded discovery queries
- Mobile usability and Core Web Vitals

Pair search data with the artist's engagement goal: site listening starts and outbound streaming clicks, then Spotify follows, saves, playlist adds, and returning listeners where available. Do not judge success by rankings, impressions, or raw traffic alone.

## Pre-publish check

- [ ] One accurate title, meta description, and canonical URL
- [ ] One clear H1 and a logical heading structure
- [ ] Visible copy is useful, original, and fact-checked
- [ ] Primary listening actions work by keyboard, mouse, and touch
- [ ] Images have appropriate alt text and are optimized
- [ ] Below-the-fold media does not unnecessarily delay the first view
- [ ] Open Graph and Twitter previews are current
- [ ] JSON-LD parses and agrees with visible, verified facts
- [ ] `robots.txt` and `sitemap.xml` are reachable and correct
- [ ] Mobile layout, reduced motion, and fallback behavior are checked
- [ ] Search and listening engagement are reviewed after deployment
