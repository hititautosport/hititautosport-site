-- Brake calculator combo tracking (Hit It HQ).
-- One row each time a visitor presses Calculate on the brake calculator.
-- Anonymous: no names, IPs or cookies. session_id is a random id made per page visit.
-- Visitors can only insert. Only HQ admins can read.

create table if not exists public.brake_calc_runs (
  id            bigint generated always as identity primary key,
  created_at    timestamptz not null default now(),
  session_id    text not null check (char_length(session_id) between 8 and 40),
  page          text not null check (page in ('blog','calculator','other')),
  front_id      text not null check (char_length(front_id) <= 20),
  front_pistons text check (char_length(front_pistons) <= 40),
  front_rotor   numeric(5,2) check (front_rotor between 8 and 20),
  rear_id       text not null check (char_length(rear_id) <= 20),
  rear_pistons  text check (char_length(rear_pistons) <= 40),
  rear_rotor    numeric(5,2) check (rear_rotor between 8 and 20),
  bore_in       numeric(6,4) check (bore_in between 0.5 and 1.5),
  assist        text check (assist in ('manual','vac','hydro')),
  pedal_ratio   numeric(5,2) check (pedal_ratio between 1 and 12),
  valve_on      boolean,
  abs           boolean,
  push_lb       numeric(6,1) check (push_lb between 0 and 400),
  tire          text check (char_length(tire) <= 20),
  hw_bias       numeric(5,4) check (hw_bias between 0 and 1),
  pedal_to_lock numeric(7,1) check (pedal_to_lock between 0 and 100000),
  tune_status   text check (char_length(tune_status) <= 12)
);

comment on table public.brake_calc_runs is
  'Brake calculator combos: one row per Calculate press on hititautosport.com. Anonymous. Insert-only for visitors.';

create index if not exists brake_calc_runs_created_at_idx on public.brake_calc_runs (created_at desc);
create index if not exists brake_calc_runs_combo_idx on public.brake_calc_runs (front_id, rear_id);

alter table public.brake_calc_runs enable row level security;

drop policy if exists "visitors log calculator runs" on public.brake_calc_runs;
create policy "visitors log calculator runs" on public.brake_calc_runs
  for insert to anon, authenticated with check (true);

drop policy if exists "hq admins read calculator runs" on public.brake_calc_runs;
create policy "hq admins read calculator runs" on public.brake_calc_runs
  for select to authenticated using ((select private.is_hq_admin()));

revoke update, delete on public.brake_calc_runs from anon, authenticated;

-- Most-tried combos. security_invoker keeps the table's RLS in force (admins only).
create or replace view public.brake_calc_combo_counts
with (security_invoker = true) as
select front_id, rear_id,
       count(*)                   as runs,
       count(distinct session_id) as visitors,
       round(avg(hw_bias) * 100, 1) as avg_bias_pct,
       round(avg(pedal_to_lock))   as avg_pedal_lb,
       max(created_at)            as last_run
from public.brake_calc_runs
group by front_id, rear_id
order by visitors desc, runs desc;

revoke all on public.brake_calc_combo_counts from anon;
