
export async function onRequest({ env }) {
  const BASE_URL = "https://supernews-v2.pages.dev";

  const headers = {
    "Content-Type": "application/xml; charset=utf-8",
    "Cache-Control": "public, max-age=0, s-maxage=300",
    "X-Content-Type-Options": "nosniff"
  };

  const escapeXML = (value) =>
    String(value ?? "").replace(/[&<>"']/g, (char) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&apos;"
    })[char]);

  const errorResponse = () =>
    new Response(
      "Sitemap temporarily unavailable",
      {
        status: 503,
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "no-store"
        }
      }
    );

  if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY) {
    return errorResponse();
  }

  try {
    const supabaseURL = env.SUPABASE_URL.replace(/\/+$/, "");

    const apiURL = new URL(
      `${supabaseURL}/rest/v1/articles`
    );

    apiURL.searchParams.set(
      "select",
      "id,title_en,content_en,published_at"
    );

    apiURL.searchParams.set("status", "eq.published");
    apiURL.searchParams.set("order", "published_at.desc");

    const response = await fetch(apiURL.toString(), {
      method: "GET",
      headers: {
        apikey: env.SUPABASE_ANON_KEY,
        Authorization: `Bearer ${env.SUPABASE_ANON_KEY}`,
        Accept: "application/json"
      }
    });

    if (!response.ok) {
      console.error("Supabase sitemap request failed:", response.status);
      return errorResponse();
    }

    const articles = await response.json();

    if (!Array.isArray(articles)) {
      return errorResponse();
    }

    const urls = [];

    // Kurasa kuu za tovuti
    const staticPages = [
      BASE_URL,
      `${BASE_URL}/about.html`,
      `${BASE_URL}/contact.html`,
      `${BASE_URL}/privacy.html`,
      `${BASE_URL}/terms.html`
    ];

    for (const page of staticPages) {
      urls.push(`
        <url>
          <loc>${escapeXML(page)}</loc>
        </url>
      `);
    }

    // Makala zote zilizochapishwa
    for (const article of articles) {
      if (article.id === null || article.id === undefined) {
        continue;
      }

      const swURL = new URL("/article.html", BASE_URL);
      swURL.searchParams.set("id", String(article.id));
      swURL.searchParams.set("lang", "sw");

      const hasEnglish =
        Boolean(String(article.title_en || "").trim()) &&
        Boolean(String(article.content_en || "").trim());

      const lastmod =
        article.published_at &&
        !Number.isNaN(Date.parse(article.published_at))
          ? `<lastmod>${new Date(article.published_at).toISOString()}</lastmod>`
          : "";

      // Makala ya Kiswahili
      urls.push(`
        <url>
          <loc>${escapeXML(swURL.toString())}</loc>
          ${lastmod}
          ${
            hasEnglish
              ? `
                <xhtml:link
                  rel="alternate"
                  hreflang="sw"
                  href="${escapeXML(swURL.toString())}"
                />
                <xhtml:link
                  rel="alternate"
                  hreflang="en"
                  href="${escapeXML(
                    new URL(
                      `/article.html?id=${encodeURIComponent(article.id)}&lang=en`,
                      BASE_URL
                    ).toString()
                  )}"
                />
                <xhtml:link
                  rel="alternate"
                  hreflang="x-default"
                  href="${escapeXML(swURL.toString())}"
                />
              `
              : ""
          }
        </url>
      `);

      // Makala ya Kiingereza ikiwa tafsiri ipo
      if (hasEnglish) {
        const enURL = new URL("/article.html", BASE_URL);
        enURL.searchParams.set("id", String(article.id));
        enURL.searchParams.set("lang", "en");

        urls.push(`
          <url>
            <loc>${escapeXML(enURL.toString())}</loc>
            ${lastmod}
            <xhtml:link
              rel="alternate"
              hreflang="sw"
              href="${escapeXML(swURL.toString())}"
            />
            <xhtml:link
              rel="alternate"
              hreflang="en"
              href="${escapeXML(enURL.toString())}"
            />
            <xhtml:link
              rel="alternate"
              hreflang="x-default"
              href="${escapeXML(swURL.toString())}"
            />
          </url>
        `);
      }
    }

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset
  xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
  xmlns:xhtml="http://www.w3.org/1999/xhtml">
  ${urls.join("\n")}
</urlset>`;

    return new Response(xml, {
      status: 200,
      headers
    });

  } catch (error) {
    console.error("SUPERNEWS sitemap generation error:", error);
    return errorResponse();
  }
}
