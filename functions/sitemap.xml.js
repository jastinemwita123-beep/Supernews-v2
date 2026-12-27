
export async function onRequest({ env }) {
  const base = "https://supernews-v2.pages.dev";

  const headers = {
    "Content-Type": "application/xml; charset=utf-8",
    "Cache-Control": "public, max-age=0, s-maxage=300",
    "X-Content-Type-Options": "nosniff"
  };

  const xmlEscape = value =>
    String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&apos;"
    })[char]);

  const errorResponse = () =>
    new Response("Unable to generate sitemap", {
      status: 503,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-cache"
      }
    });

  if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY) {
    return errorResponse();
  }

  try {
    const supabaseBase = env.SUPABASE_URL.replace(/\/+$/, "");

    const apiUrl = new URL(
      `${supabaseBase}/rest/v1/articles`
    );

    apiUrl.searchParams.set(
      "select",
      "id,title_en,content_en,published_at"
    );

    apiUrl.searchParams.set("status", "eq.published");
    apiUrl.searchParams.set("order", "published_at.desc");

    const response = await fetch(apiUrl.toString(), {
      headers: {
        apikey: env.SUPABASE_ANON_KEY,
        Authorization: `Bearer ${env.SUPABASE_ANON_KEY}`,
        Accept: "application/json"
      }
    });

    if (!response.ok) {
      return errorResponse();
    }

    const articles = await response.json();

    if (!Array.isArray(articles)) {
      return errorResponse();
    }

    const urls = [];

    // Kurasa za kawaida
    const staticPaths = [
      "",
      "/about.html",
      "/contact.html",
      "/privacy.html",
      "/terms.html"
    ];

    for (const path of staticPaths) {
      urls.push(
        `<url><loc>${xmlEscape(base + path)}</loc></url>`
      );
    }

    // Makala zilizochapishwa
    for (const article of articles) {
      if (article.id === null || article.id === undefined) {
        continue;
      }

      const swUrl = new URL("/article.html", base);
      swUrl.searchParams.set("id", String(article.id));
      swUrl.searchParams.set("lang", "sw");

      const enUrl = new URL("/article.html", base);
      enUrl.searchParams.set("id", String(article.id));
      enUrl.searchParams.set("lang", "en");

      const hasEnglish =
        Boolean(String(article.title_en || "").trim()) &&
        Boolean(String(article.content_en || "").trim());

      const lastmod = article.published_at &&
        !Number.isNaN(Date.parse(article.published_at))
          ? `<lastmod>${new Date(article.published_at).toISOString()}</lastmod>`
          : "";

      // Kiswahili
      const swAlternates = hasEnglish
        ? `
          <xhtml:link rel="alternate"
            hreflang="sw"
            href="${xmlEscape(swUrl.toString())}"/>
          <xhtml:link rel="alternate"
            hreflang="en"
            href="${xmlEscape(enUrl.toString())}"/>
          <xhtml:link rel="alternate"
            hreflang="x-default"
            href="${xmlEscape(swUrl.toString())}"/>`
        : "";

      urls.push(`
        <url>
          <loc>${xmlEscape(swUrl.toString())}</loc>
          ${lastmod}
          ${swAlternates}
        </url>
      `);

      // Kiingereza ikiwa tafsiri ipo
      if (hasEnglish) {
        urls.push(`
          <url>
            <loc>${xmlEscape(enUrl.toString())}</loc>
            ${lastmod}
            ${swAlternates}
          </url>
        `);
      }
    }

    const xml =
      '<?xml version="1.0" encoding="UTF-8"?>' +
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" ' +
      'xmlns:xhtml="http://www.w3.org/1999/xhtml">' +
      urls.join("") +
      '</urlset>';

    return new Response(xml, {
      status: 200,
      headers
    });

  } catch (error) {
    console.error("SUPERNEWS sitemap error:", error);
    return errorResponse();
  }
}
