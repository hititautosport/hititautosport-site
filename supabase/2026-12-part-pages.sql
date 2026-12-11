-- Hit It Autosport: part pages and categories (December 2026)
-- Applied to Hit It HQ on 2026-12-11. Kept here as a record; safe to run again.

alter table public.site_parts
  add column if not exists categories text[] not null default '{}',  -- category ids, e.g. {axle-brake}
  add column if not exists fitment    text   not null default '',    -- one vehicle per line
  add column if not exists in_box     text   not null default '',    -- one item per line
  add column if not exists guide_url  text   not null default '';    -- install guide (blog post) link

-- site_content only accepts known keys; allow the category list (an array, like team/builds/guides).
alter table public.site_content drop constraint if exists site_content_key_check;
alter table public.site_content add constraint site_content_key_check
  check (key = any (array['business','home','about','team','builds','cad','guides','partCategories']));
alter table public.site_content drop constraint if exists site_content_shape;
alter table public.site_content add constraint site_content_shape check (
  case when key = any (array['team','builds','guides','partCategories']) then jsonb_typeof(value) = 'array'
       else jsonb_typeof(value) = 'object' end);

-- Start the parts you already sell in a category (change any of these in /admin later).
update public.site_parts set categories = '{axle-brake}'
  where id in ('crown-vic-s550-brackets','ranger-epb-brackets','13-s550-rear-brakes-on-94-04-mustang-8-8') and categories = '{}';
update public.site_parts set categories = '{interior-accessories}'
  where id in ('visor-hook-passenger','visor-hook-mount','touareg-roof-rack') and categories = '{}';
update public.site_parts set categories = '{engine-performance,shop-tools}'
  where id in ('chrysler-3-6-lower-intake-port-cover','chrysler-3-6l-cylinder-block-off-plates','chrysler-3-6l-engine-lift-plate') and categories = '{}';

-- The category list itself (names, order, photos, on/off) lives in site_content under 'partCategories'.
insert into public.site_content (key, value) values ('partCategories', '[
  {"id":"axle-brake","name":"Axle & Brake","blurb":"Caliper brackets, parking brake mounts and axle hardware.","image":"","active":true},
  {"id":"engine-performance","name":"Engine & Performance","blurb":"Swap parts, mounts and engine-bay hardware.","image":"","active":true},
  {"id":"suspension-steering","name":"Suspension & Steering","blurb":"Brackets and parts for how the car turns and puts power down.","image":"","active":true},
  {"id":"interior-accessories","name":"Interior & Accessories","blurb":"Visor hooks, mounts and the small stuff that makes the car livable.","image":"","active":true},
  {"id":"shop-tools","name":"Shop & Tools","blurb":"Lift plates, tool organizers and shop gear we use every day.","image":"","active":true}
]'::jsonb)
on conflict (key) do nothing;
