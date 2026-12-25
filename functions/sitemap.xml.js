
export async function onRequest({ env }) {
  const base = "https://supernews-v2.pages.dev";

  const headers = {
    "content-type": "application/xml; charset=utf-8",
    "cache-control": "public, max-age=300"
  };

  const emptySitemap =
    '<?xml version="1.0" encoding="UTF-8"?>' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>';

  if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY) {
    return new Response(emptySitemap, { headers });
  }

  try {
    const response = await fetch(
      `${env.SUPABASE_URL}/rest/v1/articles?select=id,published_at&status=eq.published&order=published_at.desc`,
      {
        headers: {
          apikey: env.SUPABASE_ANON_KEY,
          Authorization: `Bearer ${env.SUPABASE_ANON_KEY}`
        }
      }
    );

    if (!response.ok) {
      return new Response("Sitemap temporarily unavailable", {
        status: 503,
        headers
      });
    }

    const articles = await response.json();

    const staticPaths = [
      "",
      "/about.html",
      "/contact.html",
      "/privacy.html",
      "/terms.html"
    ];

    const urls = staticPaths.map(path =>
      `<url><loc>${base}${path}</loc></url>`
    );

    for (const article of articles) {
      const lastmod = article.published_at
        ? `<lastmod>${new Date(article.published_at).toISOString()}</lastmod>`
        : "";

      urls.push(
        `<url><loc>${base}/article.html?id=${encodeURIComponent(article.id)}</loc>${lastmod}</url>`
      );
    }

    const xml =
      '<?xml version="1.0" encoding="UTF-8"?>' +
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      urls.join("") +
      '</urlset>';

    return new Response(xml, { headers });

  } catch (error) {
    return new Response("Sitemap temporarily unavailable", {
      status: 503,
      headers
    });
  }
}
