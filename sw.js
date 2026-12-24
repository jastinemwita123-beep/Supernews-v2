const CACHE="supernews-shell-v2";
const SUPABASE_CDN="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";
const SHELL=["./","./index.html","./article.html","./admin.html","./style.css","./public.js","./reader.js","./admin.js","./supabase-config.js","./manifest.webmanifest",SUPABASE_CDN];
self.addEventListener("install",e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL))));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k))))));
self.addEventListener("fetch",e=>{
 const u=new URL(e.request.url);
 if(e.request.method!=="GET")return;
 if(u.origin===location.origin){
  e.respondWith(fetch(e.request).then(r=>{if(r.ok&&e.request.destination!=="document"){const copy=r.clone();caches.open(CACHE).then(c=>c.put(e.request,copy));}return r;}).catch(()=>caches.match(e.request).then(r=>r||caches.match("./index.html"))));
 } else if(u.href.startsWith("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@")){
  e.respondWith(caches.match(e.request).then(cached=>cached||fetch(e.request).then(r=>{if(r.ok){const copy=r.clone();caches.open(CACHE).then(c=>c.put(e.request,copy));}return r;})));
 }
});