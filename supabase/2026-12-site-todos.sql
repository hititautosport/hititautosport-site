-- Owner portal dashboard to-do list (December 2026). Already run on Hit It HQ.
-- An item is on the list when done_at is empty and remind_on is empty or has arrived.
-- "2 weeks" sets remind_on 14 days out. Checking it off sets done_at, so finished work stays on record.
-- Only the owner's login can read or change it. This repo is public: never put the items themselves in here.
create table if not exists public.site_todos (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  title       text not null check (char_length(btrim(title)) between 1 and 160),
  note        text not null default '' check (char_length(note) <= 600),
  chat_url    text not null default '' check (chat_url = '' or chat_url ~ '^https://claude\.ai/[A-Za-z0-9/_-]+$'),
  source      text not null default 'owner' check (source in ('owner','claude')),
  remind_on   date,
  done_at     timestamptz
);
create index if not exists site_todos_open_idx on public.site_todos (done_at, remind_on, created_at);
alter table public.site_todos enable row level security;
revoke all on public.site_todos from anon, authenticated;
grant select, insert, update, delete on public.site_todos to authenticated;
grant all on public.site_todos to service_role;
drop policy if exists "hq admins manage site todos" on public.site_todos;
create policy "hq admins manage site todos" on public.site_todos for all to authenticated
  using ((select private.is_hq_admin())) with check ((select private.is_hq_admin()));
