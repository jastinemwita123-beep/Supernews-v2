export async function onRequest({ env }) {
  const base = (env.SITE_URL || "https://WEKA-DOMAIN-YAKO-HAPA").replace(/\/+$/, "");
  const headers = { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=300" };
  if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY || base.includes("WEKA-DOMAIN")) {
    return new Response('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>', { headers });
  }
  const response = await fetch(`${env.SUPABASE_URL}/rest/v1/articles?select=id,published_at&status=eq.published&order=published_at.desc`, {
    headers: { apikey: env.SUPABASE_ANON_KEY, Authorization: `Bearer ${env.SUPABASE_ANON_KEY}` }
  });
  if (!response.ok) return new Response("Sitemap temporarily unavailable", { status: 503 });
  const articles = await response.json();
  const staticPaths = ["", "/about.html", "/contact.html", "/privacy.html", "/terms.html"];
  const urls = staticPaths.map(path => `<url><loc>${base}${path}</loc></url>`);
  for (const a of articles) {
    urls.push(`<url><loc>${base}/article.html?id=${encodeURIComponent(a.id)}</loc>${a.published_at ? `<lastmod>${new Date(a.published_at).toISOString()}</lastmod>` : ""}</url>`);
  }
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join("")}</urlset>`, { headers });
}