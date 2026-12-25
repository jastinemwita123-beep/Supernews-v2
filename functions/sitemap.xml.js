
export async function onRequest({ env }) {
  const base = "https://supernews-v2.pages.dev";

  const headers = {
    "Content-Type": "application/xml; charset=utf-8",
    "Cache-Control": "no-cache"
  };

  const xmlEscape = (value) =>
    String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;");

  const errorResponse = (message) =>
    new Response(message, {
      status: 503,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-cache"
      }
    });

  if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY) {
    return errorResponse("Missing Supabase environment variables");
  }

  try {
    const response = await fetch(
      `${env.SUPABASE_URL.replace(/\/+$/, "")}/rest/v1/articles?select=id,published_at&status=eq.published&order=published_at.desc`,
      {
        headers: {
          apikey: env.SUPABASE_ANON_KEY,
          Authorization: `Bearer ${env.SUPABASE_ANON_KEY}`
        }
      }
    );

    if (!response.ok) {
      return errorResponse(
        `Supabase API error: ${response.status}`
      );
    }

    const articles = await response.json();

    if (!Array.isArray(articles)) {
      return errorResponse("Invalid Supabase response");
    }

    const staticPaths = [
      "",
      "/about.html",
      "/contact.html",
      "/privacy.html",
      "/terms.html"
    ];

    const urls = staticPaths.map((path) => {
      return `<url><loc>${xmlEscape(base + path)}</loc></url>`;
    });

    for (const article of articles) {
      if (!article.id) continue;

      const articleUrl =
        `${base}/article.html?id=${encodeURIComponent(article.id)}`;

      const lastmod = article.published_at
        ? `<lastmod>${new Date(article.published_at).toISOString()}</lastmod>`
        : "";

      urls.push(
        `<url><loc>${xmlEscape(articleUrl)}</loc>${lastmod}</url>`
      );
    }

    const xml =
      '<?xml version="1.0" encoding="UTF-8"?>' +
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      urls.join("") +
      '</urlset>';

    return new Response(xml, {
      status: 200,
      headers
    });

  } catch (error) {
    return errorResponse("Sitemap error: " + String(error));
  }
}
