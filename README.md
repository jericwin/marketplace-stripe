# Marketplace

A small local marketplace. Anyone can post an item with a photo, browse by category, search, open a listing and message the seller. No accounts.

Built with **Next.js 16** (App Router, React 19, Cache Components), **Supabase** (Postgres + Storage), **Tailwind CSS** and **Nodemailer**, deployed on **Vercel**.

## Features

- **Create a listing** with a photo, title, price, category, location, description and the seller's email. A live preview on the right shows the listing as buyers will see it while you type. Photos can be picked or dragged in; they are resized in the browser to at most 1600px and re-encoded, which strips EXIF data such as GPS location, then uploaded straight to Supabase Storage.
- **Browse** every listing, newest first, on the home page. The category list on the left (a swipeable row of tabs on phones) filters to one of 17 categories, each with its own URL like `/category/electronics`.
- **Search** by keyword from the search box. Every word must match the title, description or location, and title matches rank first. Inside a category, search stays within that category. The query lives in the URL, so results can be shared.
- **Listing page** with the full photo, price, "listed 2 hours ago in Palo Alto, CA", category, description and seller.
- **Message Seller** saves the buyer's message and email in Supabase and emails the seller, with Reply-To set to the buyer so the seller can just hit reply. Quick messages like "Is this still available?" are one tap away.
- Price `0` shows as **Free**. Your email is remembered on your device so you don't retype it.

## How it works

| Piece | File |
| --- | --- |
| Home and category pages (grid streamed in at request time) | `src/app/(browse)/`, `src/components/listing-grid.tsx` |
| Sidebar, mobile category tabs, search | `src/components/category-nav.tsx`, `src/components/search-box.tsx` |
| Listing page and message box | `src/app/item/[id]/page.tsx`, `src/components/message-seller.tsx` |
| Create form, photo upload, preview | `src/components/listing-form.tsx`, `src/lib/photo.ts` |
| Server Actions (validation with zod, insert, email) | `src/app/actions.ts`, `src/lib/email.ts` |
| Database: tables, rules, search, storage | `supabase/migrations/` |

Each page is a static shell with the database parts streamed inside Suspense boundaries. A listing can't be edited, so each listing page's data is cached (`"use cache"`) instead of queried on every view. The grid and search are always fresh.

### Data model

`listings`: `id`, `title` (3–80), `description` (≤ 2,000), `price` (numeric, 0–1,000,000), `category` (one of 17 slugs), `location` (2–80), `seller_email`, `image_url`, `created_at`.

`messages`: `id`, `listing_id` → listings, `buyer_email`, `seller_email`, `message` (1–1,000), `created_at`.

### Security

The app uses Supabase's public key, so the database enforces its own rules:

- Anyone can read listings and create listings or messages; nobody can edit or delete them.
- **Messages can't be read through the API at all**, so buyers' emails and messages stay private. They are visible only in the Supabase dashboard (and in the seller's inbox).
- Visitors can only write the listed columns. `id` and `created_at` come from the database, and a message's `seller_email` is filled in by a trigger from the listing, so a message can't be redirected to someone else.
- Check constraints enforce every length, the price range, the email format, the category list, and that photos come from this project's own bucket.
- Rate limits in the database stop the seller email from being used to spam people: 5 messages per buyer per 10 minutes, 20 per listing per hour, 10 new listings per seller per hour, plus overall hourly caps.
- The photo bucket accepts only JPG, PNG, GIF and WebP up to 5 MB.

## Run it yourself

1. Create a project at [supabase.com](https://supabase.com).
2. In the **SQL Editor**, run the files in [`supabase/migrations/`](supabase/migrations) in order.
3. Copy `.env.example` to `.env.local` and fill in the project URL and publishable key. The Gmail settings are optional.
4. Install and start:

   ```bash
   npm install
   npm run dev
   ```

5. Open http://localhost:3000.

On Vercel, add the same environment variables to the project.

## Demo listings

The sample listings use free photos from [Unsplash](https://unsplash.com) and were posted through the app's own form.
