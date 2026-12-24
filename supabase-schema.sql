-- SUPERNEWS! - salama kwa jedwali la awali la articles.
-- Hii haifuti wala kuunda upya public.articles.
create extension if not exists pgcrypto;

-- Jedwali la ruhusa za wasimamizi.
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.admin_users enable row level security;
create or replace function public.is_supernews_admin()
returns boolean language sql stable security definer
set search_path = public
as $$ select exists(select 1 from public.admin_users where user_id = auth.uid()); $$;
grant execute on function public.is_supernews_admin() to authenticated;

-- Ongeza category bila kuharibu safu zilizopo.
alter table public.articles add column if not exists category text;
alter table public.articles add column if not exists updated_at timestamptz not null default now();

alter table public.articles enable row level security;
drop policy if exists "public read published articles" on public.articles;
create policy "public read published articles" on public.articles
for select to anon, authenticated using (status = 'published' or public.is_supernews_admin());
drop policy if exists "admins manage articles" on public.articles;
create policy "admins manage articles" on public.articles
for all to authenticated using (public.is_supernews_admin()) with check (public.is_supernews_admin());

drop policy if exists "admins read own admin record" on public.admin_users;
create policy "admins read own admin record" on public.admin_users
for select to authenticated using (user_id = auth.uid());

-- Kuongeza ruhusa za kusoma picha hadharani na kupakia/kubadili/kufuta kwa admin pekee.
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('article-images','article-images',true,10485760,array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public=true, file_size_limit=10485760,
allowed_mime_types=array['image/jpeg','image/png','image/webp'];
drop policy if exists "admin_upload_images" on storage.objects;
drop policy if exists "public read article images" on storage.objects;
create policy "public read article images" on storage.objects
for select to anon, authenticated using (bucket_id='article-images');
drop policy if exists "admins upload article images" on storage.objects;
create policy "admins upload article images" on storage.objects
for insert to authenticated with check (bucket_id='article-images' and public.is_supernews_admin());
drop policy if exists "admins update article images" on storage.objects;
create policy "admins update article images" on storage.objects
for update to authenticated using (bucket_id='article-images' and public.is_supernews_admin())
with check (bucket_id='article-images' and public.is_supernews_admin());
drop policy if exists "admins delete article images" on storage.objects;
create policy "admins delete article images" on storage.objects
for delete to authenticated using (bucket_id='article-images' and public.is_supernews_admin());

-- Id ya admin itaongezwa baada ya kuchukua UUID kutoka Authentication > Users.
-- Mfano: insert into public.admin_users(user_id) values ('WEKA-UUID-YAKO-HAPA');
