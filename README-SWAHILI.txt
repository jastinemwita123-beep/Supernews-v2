SUPERNEWS! — TOLEO LA KUANZIA (BADO HALIJAUNGANISHWA NA AKAUNTI ZAKO)

MUHIMU
- Hili ni toleo la kuanzia la mradi, si tovuti iliyokwishawekwa online.
- Hakuna makala za mfano. Ukurasa wa mwanzo utaonyesha makala baada ya kuchapisha zako.
- Rasimu na picha zake huhifadhiwa ndani ya browser ya simu (IndexedDB) unapobonyeza “Hifadhi rasimu kwenye simu”.
- Rasimu hazipakwi Supabase mpaka uchague “Chapisha online”.
- Ukifuta data ya browser, ukibadilisha simu au browser, rasimu za ndani zinaweza kupotea. Kwa hiyo kabla ya kuanza kuandika makala nyingi, tutaongeza/kukagua njia ya kuhifadhi nakala (export/backup).
- Tovuti hii inahitaji internet ili kuingia kwenye dashibodi, kupakia picha, kuchapisha na kuhesabu usomaji.
- Supabase anon key ni ya public frontend; USIWEKE service_role key kwenye mafaili ya tovuti.
- Kurasa za Privacy na Terms ni rasimu, lazima zikamilishwe kabla ya uzinduzi.
- Sitemap ya makala inatolewa na Cloudflare Pages Function kwenye /sitemap.xml. Inahitaji SITE_URL na Supabase environment variables.

MAFAYILI
index.html             Ukurasa wa mwanzo
article.html           Ukurasa wa kusoma makala (bila picha ya makala)
admin.html             Dashibodi ya msimamizi
admin.js               Login, rasimu za simu, uchapishaji
public.js              Orodha ya makala zilizochapishwa
reader.js              Kusoma makala na kurekodi usomaji
supabase-config.js     URL na anon key ya Supabase
supabase-schema.sql    Jedwali, ruhusa na bucket ya picha
functions/sitemap.xml.js Sitemap inayojumuisha kurasa na makala zilizochapishwa
sw.js                  Hifadhi ya msingi ya faili za tovuti kwa matumizi ya offline

HATUA ZA KUUNGANISHA
1. Unda mradi mpya wa Supabase.
2. KWA MRADI HUU ULIOANZA: tumia supabase-schema.sql iliyorekebishwa. Inaondoa jedwali la mwanzo la articles (ambalo bado halina makala) na kulijenga kwa muundo unaotumiwa na tovuti. Iendeshe mara moja tu; usiendeshe tena baada ya kuanza kuhifadhi makala.
3. supabase-config.js tayari ina Project URL ya mradi huu. Weka Publishable key (sb_publishable_...) kwenye SUPABASE_ANON_KEY. Usitumie sb_secret au service_role key.
4. Weka hizo mbili ndani ya supabase-config.js. Usitumie service_role key.
5. Supabase > Authentication > Users: tengeneza mtumiaji wa msimamizi.
6. Nakili UUID ya mtumiaji huyo na uendeshe SQL. Kabla ya hapo, hakikisha umeingia kwa akaunti hiyo ya Auth:
   insert into public.admin_users(user_id) values ('UUID-YAKO');
7. Unganisha repository ya GitHub na Cloudflare Pages. Build command iwe tupu; output directory iwe . (root ya repository).
8. Weka Cloudflare Pages environment variables:
   SITE_URL = URL HALISI YA TOVUTI
   SUPABASE_URL = Project URL
   SUPABASE_ANON_KEY = anon/public key
9. Hakikisha tovuti inafunguka na sitemap.xml inarudisha XML sahihi.

TAHADHARI ZA KABLA YA UZINDUZI
- Thibitisha URL halisi ya tovuti kabla ya kubadilisha canonical/SEO.
- Kamilisha About, Contact, Privacy Policy na Terms.
- Jaribu login ya admin, kuhifadhi rasimu bila internet, kurudisha rasimu, kuchapisha picha/makala na kuona usomaji.
- Jaribu sera za RLS kabla ya kuweka tovuti wazi.
- Takwimu za views ni idadi ya kufunguliwa kwa makala, si idadi ya watu wa kipekee.
- Sitemap ina kurasa za msingi na makala zilizochapishwa pekee.
