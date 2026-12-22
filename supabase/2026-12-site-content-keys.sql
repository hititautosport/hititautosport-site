-- Lets the owner portal save blog posts, policies and sponsors (December 2026). Already run on Hit It HQ.
-- site_content only accepts known keys and shapes. When a portal tab starts saving a new key, add it here too.
alter table public.site_content
  drop constraint if exists site_content_key_check,
  add constraint site_content_key_check check (
    key = any (array['business','home','about','team','builds','cad','guides','partCategories','smyh','blogPosts','policies','sponsors'])
    or key ~ '^post:[a-z0-9][a-z0-9-]{0,119}$'),
  drop constraint if exists site_content_shape,
  add constraint site_content_shape check (
    case when key = any (array['team','builds','guides','partCategories','sponsors']) then jsonb_typeof(value) = 'array'
         else jsonb_typeof(value) = 'object' end);
