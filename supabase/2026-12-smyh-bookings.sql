-- Show Me Your Headlights bookings (December 2026). Already run on Hit It HQ.
-- Customers never touch this table directly: the "smyh-book" edge function checks the request and calls
-- smyh_create_booking. Only the owner's login can read or change bookings and customer photos.

create table if not exists public.smyh_bookings (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  status text not null default 'new' check (status in ('new','confirmed','done','cancelled')),
  source text not null default 'website' check (source in ('website','owner')),
  name text not null check (char_length(name) between 1 and 80),
  phone text not null default '' check (char_length(phone) <= 20),
  email text not null default '' check (char_length(email) <= 120),
  ride text not null default '' check (char_length(ride) <= 40),
  vehicle text not null default '' check (char_length(vehicle) <= 100),
  location text not null default '' check (char_length(location) <= 200),
  package text not null default '' check (char_length(package) <= 60),
  fogs boolean not null default false,
  notes text not null default '' check (char_length(notes) <= 1500),
  photos text[] not null default '{}',
  job_date date,
  job_time time,
  price numeric(8,2) check (price is null or price >= 0),
  owner_notes text not null default '' check (char_length(owner_notes) <= 3000),
  email_alert text not null default '',
  src_hash text
);
create index if not exists smyh_bookings_when on public.smyh_bookings (job_date, job_time);
alter table public.smyh_bookings enable row level security;
revoke all on public.smyh_bookings from anon, authenticated;
grant select, insert, update, delete on public.smyh_bookings to authenticated;
grant all on public.smyh_bookings to service_role;
create policy "hq admins manage smyh bookings" on public.smyh_bookings for all to authenticated
  using ((select private.is_hq_admin())) with check ((select private.is_hq_admin()));

-- Customer photos: private bucket, owner can view and delete. Uploads only come from the edge function.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('smyh-photos', 'smyh-photos', false, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
create policy "hq admins see smyh photos" on storage.objects for select to authenticated
  using (bucket_id = 'smyh-photos' and (select private.is_hq_admin()));
create policy "hq admins delete smyh photos" on storage.objects for delete to authenticated
  using (bucket_id = 'smyh-photos' and (select private.is_hq_admin()));

-- Public: which times are already spoken for. Dates and times only, nothing about who.
create or replace function public.smyh_taken() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(distinct to_char(job_date, 'YYYY-MM-DD') || ' ' || to_char(job_time, 'HH24:MI')), '[]'::jsonb)
  from public.smyh_bookings
  where status in ('new','confirmed') and job_time is not null
    and job_date >= (now() at time zone 'America/New_York')::date;
$$;
revoke all on function public.smyh_taken() from public;
grant execute on function public.smyh_taken() to anon, authenticated, service_role;

-- Called only by the edge function. Re-checks everything against the schedule and prices saved in the portal.
create or replace function public.smyh_create_booking(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  cfg jsonb; pack jsonb; d date; t time; today date := (now() at time zone 'America/New_York')::date;
  total numeric; extra numeric; new_id uuid; nm text := btrim(coalesce(p->>'name','')); src text := p->>'src_hash';
  fogs boolean := coalesce((p->>'fogs')::boolean, false);
begin
  perform pg_advisory_xact_lock(hashtext('smyh_booking'));
  select value into cfg from public.site_content where key = 'smyh';
  if cfg is null or coalesce((cfg#>>'{booking,on}')::boolean, true) is not true then
    return jsonb_build_object('ok', false, 'error', 'closed');
  end if;

  if (select count(*) from public.smyh_bookings where source = 'website' and created_at > now() - interval '1 hour'
        and (src_hash = src or phone = p->>'phone')) >= 4
     or (select count(*) from public.smyh_bookings where source = 'website' and created_at > now() - interval '1 day') >= 40 then
    return jsonb_build_object('ok', false, 'error', 'too_many');
  end if;

  begin
    d := (p->>'date')::date; t := (p->>'time')::time;
  exception when others then return jsonb_build_object('ok', false, 'error', 'slot_gone'); end;
  if d is null or t is null
     or d < today + coalesce((cfg#>>'{schedule,leadDays}')::int, 1)
     or d > today + 7 * coalesce((cfg#>>'{schedule,weeksOut}')::int, 3)
     or (d + t) at time zone 'America/New_York' <= now()
     or coalesce(cfg#>'{schedule,blocked}', '[]'::jsonb) ? to_char(d, 'YYYY-MM-DD')
     or not coalesce(cfg#>array['schedule','days', extract(dow from d)::int::text], '[]'::jsonb) ? to_char(t, 'HH24:MI')
     or exists (select 1 from public.smyh_bookings where job_date = d and job_time = t and status in ('new','confirmed')) then
    return jsonb_build_object('ok', false, 'error', 'slot_gone');
  end if;

  select x into pack from jsonb_array_elements(coalesce(cfg->'packages','[]'::jsonb)) x where x->>'name' = p->>'package' limit 1;
  -- An extra with no price saved leaves the total blank, so it shows as needing a quote.
  if pack is not null then
    total := (pack->>'price')::numeric;
    if fogs then extra := nullif(cfg#>>'{extras,fog}','')::numeric; total := total + extra; end if;
    if p->>'ride' = 'Big truck' then extra := nullif(cfg#>>'{extras,big}','')::numeric; total := total + extra; end if;
  end if;

  insert into public.smyh_bookings (name, phone, email, ride, vehicle, location, package, fogs, notes, job_date, job_time, price, src_hash)
  values (left(nm,80), left(p->>'phone',20), left(coalesce(p->>'email',''),120), left(coalesce(p->>'ride',''),40), left(coalesce(p->>'vehicle',''),100),
    left(coalesce(p->>'location',''),200), case when pack is null then 'Not sure yet' else pack->>'name' end, fogs, left(coalesce(p->>'notes',''),1500), d, t, total, src)
  returning id into new_id;

  begin
    perform private.notify('Headlight booking: ' || left(nm, 40),
      coalesce(pack->>'name','Not sure yet') || ', ' || coalesce(p->>'vehicle','') || '. ' || to_char(d, 'Dy Mon FMDD') || ' at ' || to_char(t, 'FMHH12:MI AM') || '. Open the SMYH tab in your owner portal.',
      '#', 'smyh-' || new_id::text);
  exception when others then null; end;

  return jsonb_build_object('ok', true, 'id', new_id, 'price', total);
end $$;
revoke all on function public.smyh_create_booking(jsonb) from public, anon, authenticated;
grant execute on function public.smyh_create_booking(jsonb) to service_role;

-- site_content only accepts known keys; allow the SMYH settings.
alter table public.site_content drop constraint if exists site_content_key_check;
alter table public.site_content add constraint site_content_key_check
  check (key = any (array['business','home','about','team','builds','cad','guides','partCategories','smyh']));

-- Starting settings for the page and schedule. Edited from the SMYH tab after this.
insert into public.site_content (key, value) values ('smyh', $cfg${"booking":{"on":true,"closedMessage":"I'm not taking bookings right now. Text me and I'll let you know when I'm open."},"phone":"(704) 326-1245","text":{"place":"Triad, NC","areas":"Greensboro · High Point · Lexington · Thomasville","kicker":"Let's see 'em.","headline":"Cloudy, yellow headlights","headlineRed":"made clear again.","lede":"I come to you, take the lens back to clear and seal it with a GlasWeld UV hard coat. That's factory-level protection you can't buy at the parts store.","fact1":"I come to you","fact2":"GlasWeld UV hard coat","fact3":"1 to 5 year warranty","baIntro":"Real jobs, same headlight. Slide to see the difference.","packIntro":"Every package ends with the GlasWeld UV hard coat. Not sure which one you need? Send me photos and I'll tell you.","packNote":"Prices cover both headlights, left and right. Fog lights and oversized lights, like on an F-250 or other big trucks, are extra. Final package and price are set once I see the lights in person.","coatHead":"Not a wipe-on sealer. A real hard coat.","coat1":"Headlights go yellow when the factory UV coating wears off and the sun gets to the bare plastic. Sanding them clear is only half the job. If nothing goes back on, they fog right back up.","coat2":"I finish every lens with a GlasWeld UV hard coat, a pro-only product that puts back the kind of protection your headlights had from the factory.","step1":"Send a photo of your headlights by text or email.","step2":"Choose from my open days and times. I'll text you to confirm it and the price.","step3":"At home or at work, within about 20 miles of Trinity. Greensboro, High Point, Lexington and everywhere in between.","bookIntro":"Pick your package and a time that works. I'll text you to lock it in, and you'll know the price before I start.","fine":"Results vary. Restoration may not remove haze or moisture inside the lens, cracks or crazing, deep pitting, delamination or discoloration within the plastic. Final package and price are set after inspection."},"packages":[{"name":"Quick Flash","blurb":"Light haze, coating mostly intact","price":130,"warranty":"1 year warranty","star":false,"bullets":["Light correction","Factory coating mostly intact","GlasWeld UV hard coat"]},{"name":"Full Reveal","blurb":"Yellowed and cloudy, the usual","price":170,"warranty":"3 year warranty","star":true,"bullets":["Multi-stage correction","Complete restoration","GlasWeld UV hard coat"]},{"name":"Bare It All","blurb":"The worst ones on the road","price":230,"warranty":"5 year warranty","star":false,"bullets":["Heavy oxidation or failed coating","Coarse sanding and extra passes","GlasWeld UV hard coat"]}],"extras":{"fog":null,"big":null},"schedule":{"hours":{"0":{"on":false,"first":"12:00","last":"16:00","gap":120},"1":{"on":false,"first":"17:30","last":"19:00","gap":90},"2":{"on":true,"first":"17:30","last":"19:00","gap":90},"3":{"on":true,"first":"17:30","last":"19:00","gap":90},"4":{"on":true,"first":"17:30","last":"19:00","gap":90},"5":{"on":true,"first":"17:30","last":"19:00","gap":90},"6":{"on":true,"first":"08:00","last":"14:00","gap":120}},"days":{"0":[],"1":[],"2":["17:30","19:00"],"3":["17:30","19:00"],"4":["17:30","19:00"],"5":["17:30","19:00"],"6":["08:00","10:00","12:00","14:00"]},"blocked":["2026-12-24","2026-12-25","2027-01-01"],"leadDays":1,"weeksOut":3},"gallery":[{"before":"images/headlights/silver-before.jpg","after":"images/headlights/silver-after.jpg","caption":"Peeling factory coating, taken all the way back"},{"before":"images/headlights/van-before.jpg","after":"images/headlights/van-after.jpg","caption":"Yellowed work van, back to clear"}]}$cfg$::jsonb) on conflict (key) do nothing;
