// Serves the article list for the /blog page as CSV.
//
// Source: the Google Sheet "ADHD Life & Musings — Articles", published to the web as CSV
// (Google Sheets: File → Share → Publish to web → Comma-separated values).
// Paste that published link below. Until it is set, or whenever Google can't be reached,
// the copy in the repository (data/blog-articles.csv) is served instead.
const SHEET_CSV_URL = '';

const CACHE_SECONDS = 300; // new rows appear on the site within about 5 minutes

function csvResponse(body, source) {
  return new Response(body, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Cache-Control': `public, max-age=${CACHE_SECONDS}`,
      'X-Blog-Source': source,
    },
  });
}

export async function onRequestGet({ request, env, waitUntil }) {
  const src = (env && env.BLOG_SHEET_CSV_URL) || SHEET_CSV_URL;

  if (src) {
    const cache = caches.default;
    const key = new Request(new URL('/api/blog-articles', request.url).toString());
    const hit = await cache.match(key);
    if (hit) return hit;
    try {
      const res = await fetch(src, { redirect: 'follow' });
      const text = res.ok ? await res.text() : '';
      // A sheet that isn't published returns a Google sign-in page, not CSV: ignore that.
      // Columns may be in any order; Title and Link must be there.
      const header = text.replace(/^\uFEFF/, '').split(/\r?\n/, 1)[0].toLowerCase().split(',').map(h => h.replace(/"/g, '').trim());
      if (header.includes('title') && header.includes('link')) {
        const out = csvResponse(text, 'sheet');
        waitUntil(cache.put(key, out.clone()));
        return out;
      }
    } catch (e) { /* fall through to the repository copy */ }
  }

  const asset = await env.ASSETS.fetch(new URL('/data/blog-articles.csv', request.url));
  return csvResponse(await asset.text(), 'fallback');
}
