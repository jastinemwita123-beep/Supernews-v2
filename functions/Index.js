
export async function onRequest(context) {
  const { request, env } = context;

  // Pata homepage ya kawaida kwanza
  const page = await context.next();

  if (!page.ok) return page;

  const contentType = page.headers.get("Content-Type") || "";

  if (!contentType.includes("text/html")) {
    return page;
  }

  if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY) {
    return page;
  }

  const escapeHTML = value =>
    String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[char]);

  try {
    const apiURL = new URL(
      `${env.SUPABASE_URL.replace(/\/+$/, "")}/rest/v1/articles`
    );

    apiURL.searchParams.set(
      "select",
      "id,title_sw,title_en,content_sw,content_en,image_url,category,published_at"
    );

    apiURL.searchParams.set("status", "eq.published");
    apiURL.searchParams.set("order", "published_at.desc");

    const result = await fetch(apiURL.toString(), {
      headers: {
        apikey: env.SUPABASE_ANON_KEY,
        Authorization: `Bearer ${env.SUPABASE_ANON_KEY}`,
        Accept: "application/json"
      }
    });

    if (!result.ok) return page;

    const articles = await result.json();

    if (!Array.isArray(articles)) return page;

    const cards = articles
      .filter(article =>
        article.id !== null && article.id !== undefined
      )
      .map(article => {
        const title =
          article.title_sw || article.title_en || "SUPERNEWS!";

        const content =
          article.content_sw || article.content_en || "";

        const description = String(content)
          .replace(/<[^>]*>/g, " ")
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 180);

        const href =
          `/article.html?id=${encodeURIComponent(article.id)}&lang=sw`;

        let imageHTML = "";

        if (article.image_url) {
          try {
            const imageURL = new URL(
              article.image_url,
              request.url
            );

            if (imageURL.protocol === "https:") {
              imageHTML = `
                <a href="${escapeHTML(href)}">
                  <img
                    src="${escapeHTML(imageURL.href)}"
                    alt="${escapeHTML(title)}"
                    loading="lazy"
                    decoding="async"
                  >
                </a>
              `;
            }
          } catch (_) {}
        }

        const published = article.published_at &&
          !Number.isNaN(Date.parse(article.published_at))
            ? `<time datetime="${escapeHTML(article.published_at)}">${escapeHTML(article.published_at.slice(0, 10))}</time>`
            : "";

        return `
          <article class="article-card">
            ${imageHTML}
            <div class="card-copy">
              <p class="meta">
                ${escapeHTML(article.category || "Makala")}
                ${published ? " · " + published : ""}
              </p>

              <h2>
                <a href="${escapeHTML(href)}">
                  ${escapeHTML(title)}
                </a>
              </h2>

              <p>${escapeHTML(description)}</p>

              <a class="read-link" href="${escapeHTML(href)}">
                Soma makala
              </a>
            </div>
          </article>
        `;
      });

    const articleHTML = cards.length
      ? cards.join("\n")
      : '<p class="muted">Bado hakuna makala zilizochapishwa.</p>';

    const html = await page.text();

    const pattern =
      /(<section\b(?=[^>]*\bid=["']articleList["'])[^>]*>)[\s\S]*?(<\/section>)/i;

    if (!pattern.test(html)) return page;

    const updatedHTML = html.replace(
      pattern,
      `$1\n${articleHTML}\n$2`
    );

    const headers = new Headers(page.headers);

    headers.set(
      "Content-Type",
      "text/html; charset=utf-8"
    );

    headers.set(
      "Cache-Control",
      "public, max-age=0, s-maxage=60, stale-while-revalidate=300"
    );

    return new Response(updatedHTML, {
      status: page.status,
      headers
    });

  } catch (error) {
    console.error("SUPERNEWS homepage rendering:", error);
    return page;
  }
}
