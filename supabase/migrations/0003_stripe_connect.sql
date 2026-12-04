-- Stripe Connect: sellers' connected accounts, orders, and sold listings.
--
-- `sellers` and `orders` have no public access at all. Only the app's server reads
-- and writes them, with the Supabase secret key, so nobody can point a seller's
-- payouts at another Stripe account or fake an order through the public API.

-- 1. Sold listings ---------------------------------------------------------------

-- Set only by the server when Stripe confirms a payment. Visitors can't write it:
-- the public insert grant on listings is limited to the listing's own fields.
alter table public.listings add column if not exists sold_at timestamptz;

-- 2. Sellers ---------------------------------------------------------------------

create table public.sellers (
  email              text primary key,
  stripe_account_id  text not null unique,
  -- Stripe's status for the account's card_payments capability. Buy Now shows only when 'active'.
  card_payments      text not null default 'pending'
                     check (card_payments in ('active', 'pending', 'restricted', 'unsupported')),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),

  constraint sellers_email_format check (
    email = lower(email) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 254
  ),
  constraint sellers_account_format check (stripe_account_id ~ '^acct_[A-Za-z0-9]+$')
);

alter table public.sellers enable row level security;
revoke all on public.sellers from anon, authenticated;

-- Every connect attempt creates a Stripe account, so cap how fast that can happen.
create or replace function public.before_seller_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (select count(*) from sellers where created_at > now() - interval '1 hour') >= 30 then
    raise exception 'Too many new sellers right now. Please try again in a few minutes.'
      using errcode = 'P0001', hint = 'rate_limited';
  end if;
  return new;
end;
$$;

create trigger before_seller_insert
  before insert on public.sellers
  for each row execute function public.before_seller_insert();

-- 3. Orders ----------------------------------------------------------------------

create table public.orders (
  id                   uuid primary key default gen_random_uuid(),
  listing_id           uuid not null references public.listings (id) on delete restrict,
  seller_email         text not null,
  stripe_account_id    text not null,
  checkout_session_id  text not null unique, -- one order per Checkout, so webhook retries are harmless
  payment_intent_id    text,
  buyer_email          text,
  amount_total         integer not null check (amount_total > 0),  -- cents
  application_fee      integer not null check (application_fee >= 0),
  currency             text not null,
  -- "refunded" when two buyers paid for the same item; the second is refunded automatically.
  status               text not null check (status in ('paid', 'refunded')),
  -- Which path recorded it first: Stripe's webhook, or the buyer's return from Checkout
  -- (the success page re-checks the payment with Stripe's API, so both are trustworthy).
  confirmed_via        text not null default 'webhook' check (confirmed_via in ('webhook', 'checkout_return')),
  created_at           timestamptz not null default now()
);

create index orders_listing_idx on public.orders (listing_id);

alter table public.orders enable row level security;
revoke all on public.orders from anon, authenticated;

-- 4. What the server (service_role) may do ---------------------------------------
-- This project grants no table access by default, so give the server exactly
-- what it needs: on listings, read and set sold_at; nothing else.

grant select on public.listings to service_role;
grant update (sold_at) on public.listings to service_role;
grant select, insert, update on public.sellers to service_role;
grant select, insert, update on public.orders to service_role;
