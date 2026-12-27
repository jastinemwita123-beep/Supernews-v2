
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
  const lang = requestUrl.searchParams.get("lang") === "en"
    ? "en"
    : "sw";

  const supabaseUrl = (env.SUPABASE_URL || "").replace(/\/+$/, "");
  const anonKey = env.SUPABASE_ANON_KEY;

  const errorPage = (message, status) => makePage(`<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${lang === "en" ? "Article | SUPERNEWS!" : "Makala | SUPERNEWS!"}</title>
<meta name="robots" content="noindex,follow">
</head>
<body>
<main>
<h1>${escapeHtml(message)}</h1>
<a href="/">${lang === "en" ? "Back to Home" : "Rudi mwanzo"}</a>
</main>
</body>
</html>`, status);

  if (!id || !supabaseUrl || !anonKey) {
    return errorPage(
      lang === "en" ? "Article not found." : "Makala haijapatikana.",
      404
    );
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
      return errorPage(
        lang === "en"
          ? "Unable to load this article. Please try again later."
          : "Imeshindikana kupata makala. Jaribu tena baadaye.",
        502
      );
    }

    const rows = await result.json();
    const article = rows?.[0];

    if (!article) {
      return errorPage(
        lang === "en" ? "Article not found." : "Makala haijapatikana.",
        404
      );
    }

    const swTitle = String(article.title_sw || article.title_en || "").trim();
    const enTitle = String(article.title_en || "").trim();

    const swBody = String(article.content_sw || article.content_en || "").trim();
    const enBody = String(article.content_en || "").trim();

    const hasEnglish = Boolean(enTitle && enBody);

    const title = lang === "en" && hasEnglish
      ? enTitle
      : swTitle;

    const body = lang === "en" && hasEnglish
      ? enBody
      : swBody;

    if (!title || !body) {
      return errorPage(
        lang === "en" ? "Article not found." : "Makala haijapatikana.",
        404
      );
    }

    const safeTitle = escapeHtml(title);

    const category = String(
      article.category || (lang === "en" ? "News" : "Habari")
    ).trim();

    const safeCategory = escapeHtml(category);

    // Tengeneza maelezo mafupi ya makala kwa SEO
    const plainDescription = body
      .replace(/<[^>]*>/g, " ")
      .replace(/&nbsp;/gi, " ")
      .replace(/&amp;/gi, "&")
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/gi, "'")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 160) || title;

    const description = escapeHtml(plainDescription);

    // Tarehe ya kuchapishwa
    const publishedDate = article.published_at &&
      !Number.isNaN(Date.parse(article.published_at))
        ? new Date(article.published_at).toISOString()
        : "";

    const displayDate = publishedDate
      ? new Date(publishedDate).toLocaleDateString(
          lang === "en" ? "en-US" : "sw-TZ",
          {
            day: "numeric",
            month: "long",
            year: "numeric"
          }
        )
      : "";

    // URL kuu ya makala
    const canonical = new URL("/article.html", requestUrl.origin);
    canonical.searchParams.set("id", String(article.id));
    canonical.searchParams.set("lang", lang);

    const swUrl = new URL(canonical);
    swUrl.searchParams.set("lang", "sw");

    const enUrl = new URL(canonical);
    enUrl.searchParams.set("lang", "en");

    // Hakiki picha ya makala
    let imageUrl = "";

    try {
      const candidate = new URL(article.image_url || "");

      if (candidate.protocol === "https:") {
        imageUrl = candidate.toString();
      }
    } catch {
      imageUrl = "";
    }

    // Tengeneza maudhui yanayoonekana bila JavaScript
    const safeBody = body
      .split(/\n{2,}/)
      .map(paragraph =>
        `<p>${escapeHtml(paragraph).replace(/\n/g, "<br>")}</p>`
      )
      .join("");

    // Structured Data kwa Google
    const schema = {
      "@context": "https://schema.org",
      "@type": "NewsArticle",
      "headline": title,
      "description": plainDescription,
      "articleSection": category,
      "mainEntityOfPage": {
        "@type": "WebPage",
        "@id": canonical.toString()
      },
      "publisher": {
        "@type": "Organization",
        "name": "SUPERNEWS!",
        "url": `${requestUrl.origin}/`
      },
      "inLanguage": lang
    };

    if (imageUrl) {
      schema.image = [imageUrl];
    }

    if (publishedDate) {
      schema.datePublished = publishedDate;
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
          decoding="async"
          style="display:block;width:100%;height:auto;max-height:520px;object-fit:cover;border-radius:12px;margin:18px 0;"
        >`
      : "";

    const languageLabel = lang === "sw"
      ? "Read in English"
      : "Soma kwa Kiswahili";

    const languageUrl = lang === "sw"
      ? enUrl.toString()
      : swUrl.toString();

    const homeLabel = lang === "en" ? "Home" : "Mwanzo";
    const aboutLabel = lang === "en" ? "About Us" : "Kuhusu";
    const contactLabel = lang === "en" ? "Contact Us" : "Mawasiliano";
    const adminLabel = lang === "en" ? "Admin" : "Msimamizi";

    const html = `<!doctype html>
<html lang="${lang}">
<head>

<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">

<title>${safeTitle} | SUPERNEWS!</title>

<meta name="description" content="${description}">
<meta name="robots" content="index,follow,max-image-preview:large">

<link rel="canonical" href="${escapeHtml(canonical.toString())}">

<link rel="alternate" hreflang="sw" href="${escapeHtml(swUrl.toString())}">
${hasEnglish ? `<link rel="alternate" hreflang="en" href="${escapeHtml(enUrl.toString())}">` : ""}
<link rel="alternate" hreflang="x-default" href="${escapeHtml(swUrl.toString())}">

<meta property="og:type" content="article">
<meta property="og:site_name" content="SUPERNEWS!">
<meta property="og:title" content="${safeTitle}">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${escapeHtml(canonical.toString())}">
<meta property="og:locale" content="${lang === "en" && hasEnglish ? "en_US" : "sw_TZ"}">

${imageUrl ? `<meta property="og:image" content="${escapeHtml(imageUrl)}">` : ""}

${publishedDate ? `<meta property="article:published_time" content="${publishedDate}">` : ""}

<meta name="twitter:card" content="${imageUrl ? "summary_large_image" : "summary"}">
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
<small>Our Tanzania, Our News</small>
</span>
</a>
<a class="admin-link" href="/admin.html">${adminLabel}</a>
</header>

<main class="reader wrap">

<a class="back" href="/">${lang === "en" ? "← Back to Home" : "← Rudi mwanzo"}</a>

<article id="articleContent">

<p class="meta">${safeCategory} · ${escapeHtml(displayDate)}</p>

<h1 class="article-title">${safeTitle}</h1>

${imageHtml}

<div class="article-body">
${safeBody}
</div>

${hasEnglish || lang === "en" ? `<a class="small-button" href="${escapeHtml(languageUrl)}">
${languageLabel}
</a>` : ""}

</article>
</main>

<footer class="footer">
<a href="/about.html">${aboutLabel}</a>
<a href="/contact.html">${contactLabel}</a>
<a href="/privacy.html">Privacy Policy</a>
<a href="/terms.html">Terms</a>
<p>© ${new Date().getFullYear()} SUPERNEWS!</p>
</footer>

</body>
</html>`;

    return makePage(html);

  } catch (error) {
    console.error("SUPERNEWS article error:", error);

    return errorPage(
      lang === "en"
        ? "An error occurred while loading this article."
        : "Hitilafu imetokea wakati wa kupata makala.",
      502
    );
  }
}
