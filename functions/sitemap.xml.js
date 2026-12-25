export async function onRequest(context) {
  const { env } = context;

  const baseUrl = "https://supernews-v2.pages.dev";

  const staticPages = [
    `${baseUrl}/`,
    `${baseUrl}/about.html`,
    `${baseUrl}/contact.html`,
    `${baseUrl}/privacy.html`,
    `${baseUrl}/terms.html`
  ];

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
      throw new Error(`Supabase error: ${response.status}`);
    }

    const articles = await response.json();

    const articleUrls = articles.map(article => {
      const url = `${baseUrl}/article.html?id=${encodeURIComponent(article.id)}&lang=sw`;
      const lastmod = article.published_at
        ? `<lastmod>${new Date(article.published_at).toISOString()}</lastmod>`
        : "";

      return `<url><loc>${url}</loc>${lastmod}</url>`;
    });

    const staticUrls = staticPages.map(url =>
      `<url><loc>${url}</loc></url>`
    );

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[...staticUrls, ...articleUrls].join("\n")}
</urlset>`;

    return new Response(xml, {
      headers: {
        "Content-Type": "application/xml; charset=utf-8",
        "Cache-Control": "public, max-age=300"
      }
    });

  } catch (error) {
    return new Response("Sitemap generation failed. Please try again.", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8" }
    });
  }
}
