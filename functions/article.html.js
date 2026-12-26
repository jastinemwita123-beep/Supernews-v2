
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function makePage(content, status = 200) {
  return new Response(content, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, max-age=60, s-maxage=300",
      "X-Content-Type-Options": "nosniff"
    }
  });
}

export async function onRequest({ request, env }) {
  const requestUrl = new URL(request.url);
  const id = requestUrl.searchParams.get("id");
  const lang = requestUrl.searchParams.get("lang") === "en" ? "en" : "sw";

  const supabaseUrl = (env.SUPABASE_URL || "").replace(/\/+$/, "");
  const anonKey = env.SUPABASE_ANON_KEY;

  const errorPage = (message, status) => makePage(`<!doctype html>
<html lang="sw">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>SUPERNEWS! | Makala</title>
</head>
<body>
<h1>${escapeHtml(message)}</h1>
<a href="/">Rudi mwanzo</a>
</body>
</html>`, status);

  if (!id || !supabaseUrl || !anonKey) {
    return errorPage("Makala haijapatikana / Article not found", 404);
  }

  try {
    const apiUrl = new URL(`${supabaseUrl}/rest/v1/articles`);

    apiUrl.searchParams.set("id", `eq.${id}`);
    apiUrl.searchParams.set("status", "eq.published");
    apiUrl.searchParams.set(
      "select",
      "id,title_sw,title_en,content_sw,content_en,category,published_at,image_url"
    );
    apiUrl.searchParams.set("limit", "1");

    const result = await fetch(apiUrl.toString(), {
      headers: {
        "apikey": anonKey,
        "Authorization": `Bearer ${anonKey}`,
        "Accept": "application/json"
      }
    });

    if (!result.ok) {
      return errorPage("Imeshindikana kupata makala. Jaribu tena baadaye.", 502);
    }

    const rows = await result.json();
    const article = rows?.[0];

    if (!article) {
      return errorPage("Makala haijapatikana / Article not found", 404);
    }

    const title = lang === "en"
      ? (article.title_en || article.title_sw)
      : (article.title_sw || article.title_en);

    const body = lang === "en"
      ? (article.content_en || article.content_sw)
      : (article.content_sw || article.content_en);

    const safeTitle = escapeHtml(title);
    const safeCategory = escapeHtml(article.category || "Makala");

    const plainDescription = String(body || "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 160);

    const description = escapeHtml(plainDescription);

    const safeBody = String(body || "")
      .split(/\n{2,}/)
      .map(paragraph =>
        `<p>${escapeHtml(paragraph).replace(/\n/g, "<br>")}</p>`
      )
      .join("");

    const date = article.published_at
      ? new Date(article.published_at).toLocaleDateString(
          lang === "en" ? "en-US" : "sw-TZ",
          { day: "numeric", month: "long", year: "numeric" }
        )
      : "";

    const canonical = new URL(request.url);
    canonical.searchParams.delete("lang");

    const languageUrl = new URL(request.url);
    languageUrl.searchParams.set("lang", lang === "sw" ? "en" : "sw");

    // Hakiki picha iliyohifadhiwa Supabase
    let imageUrl = "";

    try {
      const candidate = new URL(article.image_url || "");
      if (candidate.protocol === "https:" || candidate.protocol === "http:") {
        imageUrl = candidate.toString();
      }
    } catch {
      imageUrl = "";
    }

    // SEO structured data
    const schema = {
      "@context": "https://schema.org",
      "@type": "Article",
      "headline": String(title || ""),
      "description": plainDescription,
      "mainEntityOfPage": {
        "@type": "WebPage",
        "@id": canonical.toString()
      },
      "publisher": {
        "@type": "Organization",
        "name": "SUPERNEWS!",
        "url": "https://supernews-v2.pages.dev/"
      },
      "inLanguage": lang
    };

    if (imageUrl) {
      schema.image = [imageUrl];
    }

    if (
      article.published_at &&
      !Number.isNaN(Date.parse(article.published_at))
    ) {
      schema.datePublished = new Date(article.published_at).toISOString();
    }

    const schemaJson = JSON.stringify(schema)
      .replace(/</g, "\\u003c")
      .replace(/>/g, "\\u003e")
      .replace(/&/g, "\\u0026");

    const imageHtml = imageUrl
      ? `<img
          src="${escapeHtml(imageUrl)}"
          alt="${safeTitle}"
          loading="eager"
          style="display:block;width:100%;height:auto;max-height:520px;object-fit:cover;border-radius:12px;margin:18px 0;"
        >`
      : "";

    const languageLabel = lang === "sw"
      ? "Read in English"
      : "Soma kwa Kiswahili";

    const html = `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">

<title>${safeTitle} | SUPERNEWS!</title>
<meta name="description" content="${description}">
<meta name="robots" content="index,follow">

<link rel="canonical" href="${escapeHtml(canonical.toString())}">

<meta property="og:type" content="article">
<meta property="og:site_name" content="SUPERNEWS!">
<meta property="og:title" content="${safeTitle}">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${escapeHtml(canonical.toString())}">
${imageUrl ? `<meta property="og:image" content="${escapeHtml(imageUrl)}">` : ""}

<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${safeTitle}">
<meta name="twitter:description" content="${description}">
${imageUrl ? `<meta name="twitter:image" content="${escapeHtml(imageUrl)}">` : ""}

<script type="application/ld+json">${schemaJson}</script>

<link rel="stylesheet" href="/style.css">
<meta name="theme-color" content="#087443">
</head>

<body>
<header class="topbar">
<a class="brand" href="/">
<span class="flag">🇹🇿</span>
<span>SUPERNEWS<span class="bang">!</span>
<small>Tanzania Yetu, Habari Zetu</small>
</span>
</a>
<a class="admin-link" href="/admin.html">Msimamizi</a>
</header>

<main class="reader wrap">
<a class="back" href="/">← Rudi mwanzo</a>

<article id="articleContent">
<p class="meta">${safeCategory} · ${escapeHtml(date)}</p>
<h1 class="article-title">${safeTitle}</h1>

${imageHtml}

<div class="article-body">${safeBody}</div>

<a class="small-button" href="${escapeHtml(languageUrl.toString())}">
${languageLabel}
</a>
</article>
</main>

<footer class="footer">
<a href="/about.html">Kuhusu</a>
<a href="/contact.html">Mawasiliano</a>
<p>© SUPERNEWS!</p>
</footer>
</body>
</html>`;

    return makePage(html);

  } catch (error) {
    return errorPage("Hitilafu imetokea wakati wa kupata makala.", 502);
  }
}
