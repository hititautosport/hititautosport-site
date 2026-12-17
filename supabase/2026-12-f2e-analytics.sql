-- Fox 2 Edge beta analytics (Hit It HQ).
-- One anonymous row per event from the beta page at /f2e-cm3z9ju248/:
--   view    = the app opened (once per browser-tab session)
--   beat    = 20 seconds of real use (page visible AND a tap/scroll/key in the last 30 s); adds up to time spent
--   screen  = a main screen opened (home, specs, calc, garage, settings...)
--   scroll  = deepest scroll reached on a screen (25, 50, 75 or 100 percent)
--   action  = a drop-down opened or a button used (detail says which)
-- No names, IP addresses or cookies. visitor_id is a random id kept on that device so repeat visits
-- can be counted; session_id is a random id for one browser-tab visit.
-- Visitors can only insert. Only HQ admins can read. Safe to run again.

create table if not exists public.f2e_events (
  id         bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  visitor_id text not null check (char_length(visitor_id) between 8 and 40),
  session_id text not null check (char_length(session_id) between 8 and 40),
  event      text not null check (event in ('view','beat','screen','scroll','action')),
  detail     text check (char_length(detail) <= 60),
  device     text check (device in ('phone','tablet','desktop')),
  ref_host   text check (char_length(ref_host) <= 100),
  utm_source text check (char_length(utm_source) <= 50)
);
comment on table public.f2e_events is
  'Fox 2 Edge beta usage on hititautosport.com. Anonymous. Insert-only for visitors; admins read.';
create index if not exists f2e_events_created_at_idx on public.f2e_events (created_at desc);
create index if not exists f2e_events_session_idx on public.f2e_events (session_id);
create index if not exists f2e_events_event_idx on public.f2e_events (event, created_at desc);

alter table public.f2e_events enable row level security;
drop policy if exists "visitors log f2e events" on public.f2e_events;
create policy "visitors log f2e events" on public.f2e_events
  for insert to anon, authenticated with check (true);
drop policy if exists "hq admins read f2e events" on public.f2e_events;
create policy "hq admins read f2e events" on public.f2e_events
  for select to authenticated using ((select private.is_hq_admin()));
revoke update, delete on public.f2e_events from anon, authenticated;

-- Fox 2 Edge summary for the last p_days days (America/New_York days). Runs as the caller,
-- so row-level security keeps it admin-only.
create or replace function public.hq_f2e_stats(p_days int default 30)
returns jsonb language sql stable security invoker set search_path = public as $$
  with e as (
    select * from public.f2e_events
    where created_at >= now() - make_interval(days => greatest(1, least(p_days, 365)))
  ),
  sess as (   -- one row per visit
    select session_id,
           min(visitor_id) as visitor_id,
           min(created_at) as started,
           max(device) as device,
           max(coalesce(nullif(utm_source, ''), ref_host, '')) as src,
           count(*) filter (where event = 'beat') * 20 as secs,
           count(distinct detail) filter (where event = 'screen') as screens,
           max(detail::int) filter (where event = 'scroll') as depth,
           count(*) filter (where event = 'action') as actions
    from e group by session_id
  ),
  vis as (select visitor_id, count(distinct session_id) as n, count(distinct (started at time zone 'America/New_York')::date) as days from sess group by visitor_id)
  select jsonb_build_object(
    'visitors',  (select count(*) from vis),
    'visits',    (select count(*) from sess),
    'returning', (select count(*) from vis where days > 1),
    'total_secs',(select coalesce(sum(secs), 0) from sess),
    'avg_secs',  (select coalesce(round(avg(secs)), 0) from sess where secs > 0),
    'median_secs',(select coalesce(round((percentile_cont(0.5) within group (order by secs))::numeric), 0) from sess where secs > 0),
    'longest_secs',(select coalesce(max(secs), 0) from sess),
    'bounced',   (select count(*) from sess where secs = 0 and screens <= 1 and actions = 0),
    'time_buckets', (select jsonb_build_array(
        count(*) filter (where secs < 60),
        count(*) filter (where secs >= 60 and secs < 180),
        count(*) filter (where secs >= 180 and secs < 600),
        count(*) filter (where secs >= 600)) from sess),
    'scroll_buckets', (select jsonb_build_array(
        count(*) filter (where depth is null or depth < 25),
        count(*) filter (where depth = 25),
        count(*) filter (where depth = 50),
        count(*) filter (where depth = 75),
        count(*) filter (where depth >= 100)) from sess),
    'by_day', coalesce((select jsonb_agg(d order by d->>'day') from (
        select jsonb_build_object('day', (started at time zone 'America/New_York')::date,
               'visitors', count(distinct visitor_id), 'visits', count(*), 'secs', sum(secs)) d
        from sess group by (started at time zone 'America/New_York')::date) x), '[]'::jsonb),
    'screens', coalesce((select jsonb_agg(s) from (
        select jsonb_build_object('screen', detail, 'people', count(distinct visitor_id), 'opens', count(*)) s
        from e where event = 'screen' group by detail order by count(distinct visitor_id) desc, count(*) desc limit 12) x), '[]'::jsonb),
    'actions', coalesce((select jsonb_agg(a) from (
        select jsonb_build_object('action', detail, 'people', count(distinct visitor_id), 'times', count(*)) a
        from e where event = 'action' group by detail order by count(distinct visitor_id) desc, count(*) desc limit 25) x), '[]'::jsonb),
    'devices', coalesce((select jsonb_agg(d) from (
        select jsonb_build_object('device', coalesce(device, 'desktop'), 'visitors', count(distinct visitor_id)) d
        from sess group by coalesce(device, 'desktop') order by count(distinct visitor_id) desc) x), '[]'::jsonb),
    'sources', coalesce((select jsonb_agg(s) from (
        select jsonb_build_object('source', src, 'visitors', count(distinct visitor_id)) s
        from sess group by src order by count(distinct visitor_id) desc limit 10) x), '[]'::jsonb),
    'recent', coalesce((select jsonb_agg(r) from (
        select jsonb_build_object('at', started, 'device', coalesce(device, 'desktop'), 'src', src, 'secs', secs,
               'screens', screens, 'depth', depth, 'actions', actions, 'returning', (select n > 1 from vis where vis.visitor_id = sess.visitor_id)) r
        from sess order by started desc limit 15) x), '[]'::jsonb)
  );
$$;
revoke execute on function public.hq_f2e_stats(int) from public, anon;
grant execute on function public.hq_f2e_stats(int) to authenticated;
