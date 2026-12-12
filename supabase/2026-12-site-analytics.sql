-- Site analytics for the owner portal (Hit It HQ).
-- site_page_views: one anonymous row per page view on hititautosport.com.
-- No names, IPs or cookies: session_id is a random id kept for one browser tab session.
-- Visitors can only insert; only HQ admins can read. The two stats functions run as the
-- caller (security invoker), so row-level security keeps them admin-only.

create table if not exists public.site_page_views (
  id         bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  session_id text not null check (char_length(session_id) between 8 and 40),
  path       text not null check (char_length(path) between 1 and 200),
  ref_host   text check (char_length(ref_host) <= 100),
  utm_source text check (char_length(utm_source) <= 50),
  device     text check (device in ('phone','tablet','desktop'))
);
comment on table public.site_page_views is
  'Page views on hititautosport.com, one row per view. Anonymous. Insert-only for visitors; admins read.';
create index if not exists site_page_views_created_at_idx on public.site_page_views (created_at desc);

alter table public.site_page_views enable row level security;
drop policy if exists "visitors log page views" on public.site_page_views;
create policy "visitors log page views" on public.site_page_views
  for insert to anon, authenticated with check (true);
drop policy if exists "hq admins read page views" on public.site_page_views;
create policy "hq admins read page views" on public.site_page_views
  for select to authenticated using ((select private.is_hq_admin()));
revoke update, delete on public.site_page_views from anon, authenticated;

-- Site traffic summary for the last p_days days (America/New_York days).
create or replace function public.hq_site_stats(p_days int default 30)
returns jsonb language sql stable security invoker set search_path = public as $$
  with v as (
    select * from public.site_page_views
    where created_at >= now() - make_interval(days => greatest(1, least(p_days, 365)))
  )
  select jsonb_build_object(
    'views',    (select count(*) from v),
    'visitors', (select count(distinct session_id) from v),
    'by_day',   coalesce((select jsonb_agg(d order by d->>'day') from (
                  select jsonb_build_object('day', (created_at at time zone 'America/New_York')::date,
                    'views', count(*), 'visitors', count(distinct session_id)) d
                  from v group by (created_at at time zone 'America/New_York')::date) x), '[]'::jsonb),
    'pages',    coalesce((select jsonb_agg(p) from (
                  select jsonb_build_object('path', path, 'views', count(*), 'visitors', count(distinct session_id)) p
                  from v group by path order by count(distinct session_id) desc, count(*) desc limit 15) x), '[]'::jsonb),
    'sources',  coalesce((select jsonb_agg(s) from (
                  select jsonb_build_object('source', coalesce(nullif(utm_source,''), ref_host, ''), 'visitors', count(distinct session_id)) s
                  from v group by coalesce(nullif(utm_source,''), ref_host, '') order by count(distinct session_id) desc limit 15) x), '[]'::jsonb),
    'devices',  coalesce((select jsonb_agg(d) from (
                  select jsonb_build_object('device', coalesce(device,'desktop'), 'visitors', count(distinct session_id)) d
                  from v group by coalesce(device,'desktop') order by count(distinct session_id) desc) x), '[]'::jsonb)
  );
$$;

-- Brake calculator summary for the last p_days days.
create or replace function public.hq_calc_stats(p_days int default 30)
returns jsonb language sql stable security invoker set search_path = public as $$
  with r as (
    select * from public.brake_calc_runs
    where created_at >= now() - make_interval(days => greatest(1, least(p_days, 365)))
  )
  select jsonb_build_object(
    'runs',   (select count(*) from r),
    'people', (select count(distinct session_id) from r),
    'combos', (select count(distinct (front_id, rear_id)) from r),
    'fronts', coalesce((select jsonb_agg(f) from (
                select jsonb_build_object('id', front_id, 'people', count(distinct session_id), 'runs', count(*)) f
                from r group by front_id order by count(distinct session_id) desc, count(*) desc limit 20) x), '[]'::jsonb),
    'rears',  coalesce((select jsonb_agg(f) from (
                select jsonb_build_object('id', rear_id, 'people', count(distinct session_id), 'runs', count(*)) f
                from r group by rear_id order by count(distinct session_id) desc, count(*) desc limit 20) x), '[]'::jsonb),
    'pairs',  coalesce((select jsonb_agg(c) from (
                select jsonb_build_object('front', front_id, 'rear', rear_id, 'people', count(distinct session_id), 'runs', count(*),
                  'bias', round(avg(hw_bias) * 100, 1), 'pedal', round(avg(pedal_to_lock))) c
                from r group by front_id, rear_id order by count(distinct session_id) desc, count(*) desc limit 15) x), '[]'::jsonb),
    'assist', coalesce((select jsonb_agg(a) from (
                select jsonb_build_object('assist', coalesce(assist,'manual'), 'people', count(distinct session_id)) a
                from r group by coalesce(assist,'manual') order by count(distinct session_id) desc) x), '[]'::jsonb),
    'bores',  coalesce((select jsonb_agg(b) from (
                select jsonb_build_object('bore', bore_in, 'people', count(distinct session_id)) b
                from r where bore_in is not null group by bore_in order by count(distinct session_id) desc limit 6) x), '[]'::jsonb),
    'recent', coalesce((select jsonb_agg(z) from (
                select jsonb_build_object('at', created_at, 'front', front_id, 'rear', rear_id, 'assist', assist,
                  'bore', bore_in, 'bias', round(hw_bias * 100, 1), 'pedal', round(pedal_to_lock), 'page', page) z
                from r order by created_at desc limit 12) x), '[]'::jsonb)
  );
$$;

revoke execute on function public.hq_site_stats(int) from public, anon;
revoke execute on function public.hq_calc_stats(int) from public, anon;
grant execute on function public.hq_site_stats(int) to authenticated;
grant execute on function public.hq_calc_stats(int) to authenticated;
