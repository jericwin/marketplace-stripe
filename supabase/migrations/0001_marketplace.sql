-- Marketplace: listings, buyer messages, photo storage, search and abuse limits.
-- Run once in the Supabase SQL editor (or with `supabase db push`).

create extension if not exists pg_trgm with schema extensions;

-- 1. Listings -----------------------------------------------------------------

create table public.listings (
  id           uuid primary key default gen_random_uuid(),
  title        text          not null,
  description  text          not null default '',
  price        numeric(10,2) not null,
  category     text          not null,
  seller_email text          not null,
  image_url    text          not null,
  location     text          not null,
  created_at   timestamptz   not null default now(),

  constraint listings_title_length       check (char_length(btrim(title)) between 3 and 80),
  constraint listings_description_length check (char_length(description) <= 2000),
  constraint listings_price_range        check (price >= 0 and price <= 1000000),
  constraint listings_location_length    check (char_length(btrim(location)) between 2 and 80),
  constraint listings_seller_email       check (
    char_length(seller_email) <= 254 and seller_email ~* '^[^@\s]+@[^@\s]+\.[a-z]{2,}$'
  ),
  constraint listings_category           check (category in (
    'vehicles', 'property-rentals', 'apparel', 'electronics', 'entertainment', 'family',
    'free-stuff', 'garden-outdoor', 'hobbies', 'home-goods', 'home-improvement',
    'musical-instruments', 'office-supplies', 'pet-supplies', 'sporting-goods',
    'toys-games', 'classifieds'
  )),
  -- Photos must come from this project's own `listing-images` bucket.
  constraint listings_image_url_origin   check (
    image_url ~ '^https://[a-z0-9-]+\.supabase\.co/storage/v1/object/public/listing-images/'
  )
);

create index listings_created_at_idx on public.listings (created_at desc, id desc);
create index listings_category_idx   on public.listings (category, created_at desc);
create index listings_search_idx     on public.listings
  using gin ((lower(title || ' ' || description)) extensions.gin_trgm_ops);

-- 2. Messages -----------------------------------------------------------------

create table public.messages (
  id           uuid primary key default gen_random_uuid(),
  listing_id   uuid        not null references public.listings (id) on delete cascade,
  buyer_email  text        not null,
  seller_email text        not null,
  message      text        not null,
  created_at   timestamptz not null default now(),

  constraint messages_buyer_email check (
    char_length(buyer_email) <= 254 and buyer_email ~* '^[^@\s]+@[^@\s]+\.[a-z]{2,}$'
  ),
  constraint messages_message_length check (char_length(btrim(message)) between 1 and 1000)
);

create index messages_listing_idx on public.messages (listing_id, created_at desc);
create index messages_buyer_idx   on public.messages (buyer_email, created_at desc);

-- 3. Access rules -------------------------------------------------------------
-- No login. Anyone can browse listings and post one. Messages are write-only:
-- a buyer's email and message are never readable through the public API.

alter table public.listings enable row level security;
alter table public.messages enable row level security;

create policy "Anyone can browse listings" on public.listings
  for select to anon, authenticated using (true);

create policy "Anyone can post a listing" on public.listings
  for insert to anon, authenticated with check (true);

create policy "Anyone can message a seller" on public.messages
  for insert to anon, authenticated with check (true);

-- Visitors only supply these columns; ids, timestamps and the seller's address
-- always come from the database.
revoke all on public.listings, public.messages from anon, authenticated;
grant select on public.listings to anon, authenticated;
grant insert (title, description, price, category, seller_email, image_url, location)
  on public.listings to anon, authenticated;
grant insert (listing_id, buyer_email, message) on public.messages to anon, authenticated;

-- 4. Integrity and abuse limits -----------------------------------------------

-- A message always goes to the listing's real seller, whatever the client sends.
-- Limits keep the seller-notification email from being used to spam people.
create or replace function public.before_message_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  select seller_email into new.seller_email from listings where id = new.listing_id;
  if new.seller_email is null then
    raise exception 'That listing no longer exists.' using errcode = 'P0002';
  end if;

  if (select count(*) from messages
      where buyer_email = new.buyer_email and created_at > now() - interval '10 minutes') >= 5 then
    raise exception 'You are sending messages too quickly. Please wait a few minutes.'
      using errcode = 'P0001', hint = 'rate_limited';
  end if;

  if (select count(*) from messages
      where listing_id = new.listing_id and created_at > now() - interval '1 hour') >= 20 then
    raise exception 'This seller has received a lot of messages. Please try again later.'
      using errcode = 'P0001', hint = 'rate_limited';
  end if;

  if (select count(*) from messages where created_at > now() - interval '1 hour') >= 100 then
    raise exception 'Messaging is busy right now. Please try again later.'
      using errcode = 'P0001', hint = 'rate_limited';
  end if;

  return new;
end;
$$;

create trigger messages_before_insert
  before insert on public.messages
  for each row execute function public.before_message_insert();

create or replace function public.before_listing_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.seller_email := lower(btrim(new.seller_email));
  new.title := btrim(new.title);
  new.location := btrim(new.location);

  if (select count(*) from listings
      where seller_email = new.seller_email and created_at > now() - interval '1 hour') >= 10 then
    raise exception 'You have posted a lot of listings in the last hour. Please try again later.'
      using errcode = 'P0001', hint = 'rate_limited';
  end if;

  if (select count(*) from listings where created_at > now() - interval '1 hour') >= 100 then
    raise exception 'Posting is busy right now. Please try again later.'
      using errcode = 'P0001', hint = 'rate_limited';
  end if;

  return new;
end;
$$;

create trigger listings_before_insert
  before insert on public.listings
  for each row execute function public.before_listing_insert();

revoke execute on function public.before_message_insert(), public.before_listing_insert()
  from public, anon, authenticated;

-- 5. Search -------------------------------------------------------------------
-- Every word must appear in the title or description, so "red bike" finds
-- "Red mountain bike". Title matches rank first.

create or replace function public.search_listings(search text default null, cat text default null)
returns setof public.listings
language sql
stable
security invoker
set search_path = public
as $$
  with words as (
    select replace(replace(replace(w, '\', '\\'), '%', '\%'), '_', '\_') as w
    from unnest(regexp_split_to_array(lower(btrim(coalesce(search, ''))), '\s+')) as w
    where w <> ''
  )
  select l.*
  from listings l
  where (cat is null or l.category = cat)
    and not exists (
      select 1 from words
      where lower(l.title || ' ' || l.description) not like '%' || words.w || '%'
    )
  order by
    (select count(*) from words where lower(l.title) like '%' || words.w || '%') desc,
    l.created_at desc,
    l.id desc
  limit 120;
$$;

grant execute on function public.search_listings(text, text) to anon, authenticated;

-- 6. Photo storage ------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'listing-images',
  'listing-images',
  true,
  5242880, -- 5 MB
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update set
  public             = excluded.public,
  file_size_limit    = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Public buckets serve files without a read policy; uploads still need one.
create policy "Anyone can upload listing photos" on storage.objects
  for insert to anon, authenticated
  with check (bucket_id = 'listing-images');
