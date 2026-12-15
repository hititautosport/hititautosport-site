-- Hit It Autosport: optional 3D model for each hard part (December 2026)
-- Safe to run again. Paste into Supabase > SQL Editor > Run.
alter table public.site_parts
  add column if not exists model_url text not null default '';  -- e.g. models/lift-plate.glb
