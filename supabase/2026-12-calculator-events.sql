-- Handbrake and wheel fitment calculator usage, plus an all-calculators summary (Hit It HQ).
-- Uses the existing site_events table. Anonymous, insert-only for visitors, admins read. Safe to run again.

alter table public.site_events drop constraint if exists site_events_tool_check;
alter table public.site_events add constraint site_events_tool_check check (tool in ('rear_calc','handbrake','wheel_fit'));
alter table public.site_events drop constraint if exists site_events_event_check;
alter table public.site_events add constraint site_events_event_check
  check (event in ('used','tab','export','import','setup_added','autotune','pdf_failed','pick','share'));

-- Runs as the caller, so row-level security keeps it admin-only.
create or replace function public.hq_tool_stats(p_days int default 30)
returns jsonb language sql stable security invoker set search_path = public as $$
  with since as (select now() - make_interval(days => greatest(1, least(p_days, 365))) as t),
  tools(tool, path) as (values ('brake','/brake-calculator'), ('rear_calc','/rear-suspension-calculator'),
                               ('handbrake','/handbrake-calculator'), ('wheel_fit','/wheel-fitment-calculator')),
  pv as (select t.tool, v.session_id, v.ref_host, v.utm_source, v.device
         from public.site_page_views v join tools t on t.path = v.path, since where v.created_at >= since.t),
  ev as (select e.tool, e.session_id, e.event, e.detail from public.site_events e, since where e.created_at >= since.t),
  used as (select tool, session_id from ev where event = 'used'
           union select 'brake', b.session_id from public.brake_calc_runs b, since where b.created_at >= since.t)
  select jsonb_object_agg(t.tool, jsonb_build_object(
    'views',    (select count(*) from pv where pv.tool = t.tool),
    'visitors', (select count(distinct session_id) from pv where pv.tool = t.tool),
    'users',    (select count(distinct session_id) from used where used.tool = t.tool),
    'shares',   (select count(*) from ev where ev.tool = t.tool and event = 'share'),
    'compares', (select count(*) from ev where ev.tool = t.tool and event = 'setup_added'),
    'picks', coalesce((select jsonb_agg(p) from (
        select jsonb_build_object('pick', detail, 'people', count(distinct session_id)) p
        from ev where ev.tool = t.tool and event = 'pick' and detail is not null
        group by detail order by count(distinct session_id) desc, detail limit 200) x), '[]'::jsonb),
    'devices', coalesce((select jsonb_agg(d) from (
        select jsonb_build_object('device', coalesce(device, 'desktop'), 'visitors', count(distinct session_id)) d
        from pv where pv.tool = t.tool group by coalesce(device, 'desktop') order by count(distinct session_id) desc) x), '[]'::jsonb),
    'sources', coalesce((select jsonb_agg(s) from (
        select jsonb_build_object('source', coalesce(nullif(utm_source, ''), ref_host, ''), 'visitors', count(distinct session_id)) s
        from pv where pv.tool = t.tool group by coalesce(nullif(utm_source, ''), ref_host, '') order by count(distinct session_id) desc limit 10) x), '[]'::jsonb)
  )) from tools t;
$$;
revoke execute on function public.hq_tool_stats(int) from public, anon;
grant execute on function public.hq_tool_stats(int) to authenticated;
