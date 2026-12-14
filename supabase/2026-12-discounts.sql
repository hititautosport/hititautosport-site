-- Site-wide discounts for hititautosport.com (Hit It HQ).
-- 1. A timed sale lives in site_settings under the key 'sale' (public, the site shows it).
-- 2. Discount codes live in site_discount_codes. Only HQ admins can list or edit them.
--    Checkout asks site_check_discount(code) about ONE code at a time, so nobody can
--    download the list of codes.

alter table public.site_settings drop constraint if exists site_settings_key_check;
alter table public.site_settings add constraint site_settings_key_check
  check (key = any (array['pages','shop','banner','shipping','sale']));

create table if not exists public.site_discount_codes (
  code          text primary key check (code ~ '^[A-Z0-9_-]{3,30}$'),
  percent       int  not null default 0 check (percent between 0 and 90),
  applies_to    text not null default 'all' check (applies_to in ('all','parts','merch')),
  free_shipping boolean not null default false,
  min_order     numeric(10,2) check (min_order is null or min_order >= 0),
  starts_at     timestamptz,
  ends_at       timestamptz,
  active        boolean not null default true,
  note          text check (char_length(note) <= 200),
  created_at    timestamptz not null default now(),
  check (percent > 0 or free_shipping)
);
comment on table public.site_discount_codes is
  'Discount codes for the website shop. Edited in /admin. Checked one at a time by site_check_discount().';

alter table public.site_discount_codes enable row level security;
drop policy if exists "hq admins manage discount codes" on public.site_discount_codes;
create policy "hq admins manage discount codes" on public.site_discount_codes
  for all to authenticated
  using ((select private.is_hq_admin()))
  with check ((select private.is_hq_admin()));
revoke all on public.site_discount_codes from anon;

-- Returns the code's details if it exists and is usable right now, otherwise null.
create or replace function public.site_check_discount(p_code text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'code', c.code, 'percent', c.percent, 'appliesTo', c.applies_to,
    'freeShipping', c.free_shipping, 'minOrder', c.min_order, 'endsAt', c.ends_at)
  from public.site_discount_codes c
  where c.code = upper(btrim(coalesce(p_code, '')))
    and c.active
    and (c.starts_at is null or c.starts_at <= now())
    and (c.ends_at is null or c.ends_at > now());
$$;
revoke execute on function public.site_check_discount(text) from public;
grant execute on function public.site_check_discount(text) to anon, authenticated;
