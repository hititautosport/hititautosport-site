-- Hit It Autosport: files buyers download after checkout (December 2026). Already run.
-- Private bucket: only the owner's login can read or change it. Buyers get short-lived links from the
-- "part-files" edge function after it confirms with the website that the order was paid.
alter table public.site_parts add column if not exists file_name text not null default '';
insert into storage.buckets (id, name, public, file_size_limit) values ('part-files', 'part-files', false, 52428800) on conflict (id) do nothing;
create policy "hq admins see part files" on storage.objects for select to authenticated using (bucket_id = 'part-files' and (select private.is_hq_admin()));
create policy "hq admins upload part files" on storage.objects for insert to authenticated with check (bucket_id = 'part-files' and (select private.is_hq_admin()));
create policy "hq admins update part files" on storage.objects for update to authenticated using (bucket_id = 'part-files' and (select private.is_hq_admin())) with check (bucket_id = 'part-files' and (select private.is_hq_admin()));
create policy "hq admins delete part files" on storage.objects for delete to authenticated using (bucket_id = 'part-files' and (select private.is_hq_admin()));
