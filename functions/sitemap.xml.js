
export async function onRequest(context) {
  const { env } = context;

  try {
    if (!env.SUPABASE_URL) {
      throw new Error("SUPABASE_URL haijapatikana Cloudflare.");
    }

    if (!env.SUPABASE_ANON_KEY) {
      throw new Error("SUPABASE_ANON_KEY haijapatikana Cloudflare.");
    }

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
      throw new Error(`Supabase imerudisha HTTP ${response.status}.`);
    }

    const articles = await response.json();

    const pages = [
      "https://supernews-v2.pages.dev/",
      "https://supernews-v2.pages.dev/about.html",
      "https://supernews-v2.pages.dev/contact.html",
      "https://supernews-v2.pages.dev/privacy.html",
      "https://supernews-v2.pages.dev/terms.html"
    ];

    const urls = pages.map(url => `<url><loc>${url}</loc></url>`);

    articles.forEach(article => {
      const url = `https://supernews-v2.pages.dev/article.html?id=${encodeURIComponent(article.id)}&lang=sw`;
      urls.push(`<url><loc>${url}</loc></url>`);
    });

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join("\n")}
</urlset>`;

    return new Response(xml, {
      headers: {
        "Content-Type": "application/xml; charset=utf-8"
      }
    });

  } catch (error) {
    return new Response(error.message || "Unknown error", {
      status: 503,
      headers: {
        "Content-Type": "text/plain; charset=utf-8"
      }
    });
  }
}
