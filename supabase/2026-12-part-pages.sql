-- Hit It Autosport: part pages and categories (December 2026)
-- Run once: Supabase -> Hit It HQ -> SQL Editor -> New query -> paste all of this -> Run.
-- Safe to run more than once.

alter table public.site_parts
  add column if not exists categories text[] not null default '{}',  -- category ids, e.g. {axle-brake}
  add column if not exists fitment    text   not null default '',    -- one vehicle per line
  add column if not exists in_box     text   not null default '',    -- one item per line
  add column if not exists guide_url  text   not null default '';    -- install guide (blog post) link

-- Start the parts you already sell in a category (change any of these in /admin later).
update public.site_parts set categories = '{axle-brake}'
  where categories = '{}' and (name ilike '%brake%' or name ilike '%axle%');
update public.site_parts set categories = '{engine-performance,shop-tools}'
  where categories = '{}' and (name ilike '%pentastar%' or name ilike '%lift plate%');
update public.site_parts set categories = '{interior-accessories}'
  where categories = '{}' and (name ilike '%visor%' or name ilike '%roof rack%' or name ilike '%steering wheel hook%');

-- The category list itself (names, order, photos, on/off) lives in site_content under 'partCategories'.
insert into public.site_content (key, value) values ('partCategories', '[
  {"id":"axle-brake","name":"Axle & Brake","blurb":"Caliper brackets, parking brake mounts and axle hardware.","image":"","active":true},
  {"id":"engine-performance","name":"Engine & Performance","blurb":"Swap parts, mounts and engine-bay hardware.","image":"","active":true},
  {"id":"suspension-steering","name":"Suspension & Steering","blurb":"Brackets and parts for how the car turns and puts power down.","image":"","active":true},
  {"id":"interior-accessories","name":"Interior & Accessories","blurb":"Visor hooks, mounts and the small stuff that makes the car livable.","image":"","active":true},
  {"id":"shop-tools","name":"Shop & Tools","blurb":"Lift plates, tool organizers and shop gear we use every day.","image":"","active":true}
]'::jsonb)
on conflict (key) do nothing;
