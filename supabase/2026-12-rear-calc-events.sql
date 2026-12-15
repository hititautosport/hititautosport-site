-- Rear suspension calculator usage (Hit It HQ).
-- One anonymous row per event: first real use, first visit to each tab, exports, reopened files,
-- added setups and auto-tune runs. No names, IPs, cookies or measurements.
-- Visitors can only insert. Only HQ admins can read. Safe to run again.

create table if not exists public.site_events (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  session_id  text not null check (char_length(session_id) between 8 and 40),
  tool        text not null check (tool in ('rear_calc')),
  event       text not null check (event in ('used','tab','export','import','setup_added','autotune','pdf_failed')),
  detail      text check (char_length(detail) <= 20),      -- tab name or export type
  layout      text check (char_length(layout) <= 4),       -- f4, ph, p3, wa, ta, wc
  use_profile text check (char_length(use_profile) <= 8)   -- drift, auto, road, drag
);
comment on table public.site_events is
  'Tool usage events on hititautosport.com. Anonymous. Insert-only for visitors; admins read.';
create index if not exists site_events_created_at_idx on public.site_events (created_at desc);
create index if not exists site_events_tool_event_idx on public.site_events (tool, event);

alter table public.site_events enable row level security;
drop policy if exists "visitors log tool events" on public.site_events;
create policy "visitors log tool events" on public.site_events
  for insert to anon, authenticated with check (true);
drop policy if exists "hq admins read tool events" on public.site_events;
create policy "hq admins read tool events" on public.site_events
  for select to authenticated using ((select private.is_hq_admin()));
revoke update, delete on public.site_events from anon, authenticated;

-- Rear calculator summary for the last p_days days. Runs as the caller, so RLS keeps it admin-only.
create or replace function public.hq_rear_stats(p_days int default 30)
returns jsonb language sql stable security invoker set search_path = public as $$
  with since as (select now() - make_interval(days => greatest(1, least(p_days, 365))) as t),
  pv as (select session_id, ref_host, utm_source, device from public.site_page_views, since
         where path = '/rear-suspension-calculator' and created_at >= since.t),
  ev as (select * from public.site_events, since
         where tool = 'rear_calc' and created_at >= since.t)
  select jsonb_build_object(
    'views',      (select count(*) from pv),
    'visitors',   (select count(distinct session_id) from pv),
    'users',      (select count(distinct session_id) from ev where event = 'used'),
    'exports',    (select count(*) from ev where event = 'export'),
    'exporters',  (select count(distinct session_id) from ev where event = 'export'),
    'imports',    (select count(distinct session_id) from ev where event = 'import'),
    'setups',     (select count(*) from ev where event = 'setup_added'),
    'autotuners', (select count(distinct session_id) from ev where event = 'autotune'),
    'pdf_failed', (select count(*) from ev where event = 'pdf_failed'),
    'export_kinds', coalesce((select jsonb_agg(k) from (
        select jsonb_build_object('kind', detail, 'exports', count(*), 'people', count(distinct session_id)) k
        from ev where event = 'export' group by detail order by count(*) desc) x), '[]'::jsonb),
    'layouts', coalesce((select jsonb_agg(l) from (
        select jsonb_build_object('layout', layout, 'people', count(distinct session_id)) l
        from ev where event = 'used' and layout is not null group by layout order by count(distinct session_id) desc) x), '[]'::jsonb),
    'uses', coalesce((select jsonb_agg(u) from (
        select jsonb_build_object('use', use_profile, 'people', count(distinct session_id)) u
        from ev where event = 'used' and use_profile is not null group by use_profile order by count(distinct session_id) desc) x), '[]'::jsonb),
    'tabs', coalesce((select jsonb_agg(t) from (
        select jsonb_build_object('tab', detail, 'people', count(distinct session_id)) t
        from ev where event = 'tab' group by detail order by count(distinct session_id) desc) x), '[]'::jsonb),
    'devices', coalesce((select jsonb_agg(d) from (
        select jsonb_build_object('device', coalesce(device, 'desktop'), 'visitors', count(distinct session_id)) d
        from pv group by coalesce(device, 'desktop') order by count(distinct session_id) desc) x), '[]'::jsonb),
    'sources', coalesce((select jsonb_agg(s) from (
        select jsonb_build_object('source', coalesce(nullif(utm_source, ''), ref_host, ''), 'visitors', count(distinct session_id)) s
        from pv group by coalesce(nullif(utm_source, ''), ref_host, '') order by count(distinct session_id) desc limit 10) x), '[]'::jsonb)
  );
$$;
revoke execute on function public.hq_rear_stats(int) from public, anon;
grant execute on function public.hq_rear_stats(int) to authenticated;
