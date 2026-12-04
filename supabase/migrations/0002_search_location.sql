-- Keyword search also matches the location, so "palo alto" finds items listed there.

drop index if exists public.listings_search_idx;
create index listings_search_idx on public.listings
  using gin ((lower(title || ' ' || description || ' ' || location)) extensions.gin_trgm_ops);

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
      where lower(l.title || ' ' || l.description || ' ' || l.location) not like '%' || words.w || '%'
    )
  order by
    (select count(*) from words where lower(l.title) like '%' || words.w || '%') desc,
    l.created_at desc,
    l.id desc
  limit 120;
$$;
