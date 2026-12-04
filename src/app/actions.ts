"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { CATEGORY_SLUGS } from "@/lib/categories";
import { notifySeller } from "@/lib/email";
import { getListing } from "@/lib/listings";
import { getSupabase, PHOTO_URL_PREFIX } from "@/lib/supabase";

export type FieldErrors = Partial<Record<string, string>>;
export type ActionResult = { ok: false; error?: string; fieldErrors?: FieldErrors };

const email = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, "That email address is too long.")
  .email("Enter a valid email address.");

const listingSchema = z.object({
  title: z.string().trim().min(3, "Give your listing a title of at least 3 characters.").max(80, "Keep the title under 80 characters."),
  description: z.string().trim().max(2000, "Keep the description under 2,000 characters."),
  price: z.coerce
    .number({ message: "Enter a price." })
    .min(0, "The price can't be negative.")
    .max(1_000_000, "The price must be under $1,000,000.")
    .refine((n) => Math.round(n * 100) === n * 100, "Use at most two decimal places."),
  category: z.enum(CATEGORY_SLUGS, { message: "Choose a category." }),
  location: z.string().trim().min(2, "Add a location, like Palo Alto, CA.").max(80, "Keep the location under 80 characters."),
  seller_email: email,
  image_url: z
    .string()
    .refine((url) => url.startsWith(PHOTO_URL_PREFIX), "Add a photo of your item."),
});

export type ListingInput = z.input<typeof listingSchema>;

function fieldErrorsOf(error: z.ZodError): FieldErrors {
  const errors: FieldErrors = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0]);
    errors[key] ??= issue.message;
  }
  return errors;
}

/** Turns a database error into something a visitor can act on. */
function friendlyDbError(error: { code?: string; message: string }): string {
  if (error.code === "P0001" || error.code === "P0002") return error.message; // our own trigger messages
  if (error.code === "23514") return "Some details didn't pass validation. Please check the form and try again.";
  return "Something went wrong saving to the database. Please try again.";
}

export async function createListing(input: ListingInput): Promise<ActionResult> {
  const parsed = listingSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrorsOf(parsed.error) };

  const { data, error } = await getSupabase()
    .from("listings")
    .insert(parsed.data)
    .select("id")
    .single();

  if (error) return { ok: false, error: friendlyDbError(error) };

  redirect(`/item/${data.id}?posted=1`);
}

const messageSchema = z.object({
  listingId: z.string().uuid(),
  buyerEmail: email,
  message: z.string().trim().min(1, "Write a message to the seller.").max(1000, "Keep your message under 1,000 characters."),
});

export type MessageInput = z.input<typeof messageSchema>;
export type MessageResult = { ok: true; emailed: boolean } | ActionResult;

async function siteOrigin(): Promise<string> {
  const production = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (production) return `https://${production}`;
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const protocol = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${protocol}://${host}`;
}

export async function sendMessage(input: MessageInput): Promise<MessageResult> {
  const parsed = messageSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrorsOf(parsed.error) };

  const { listingId, buyerEmail, message } = parsed.data;

  // The database fills in the seller's address from the listing and enforces rate limits.
  const { error } = await getSupabase()
    .from("messages")
    .insert({ listing_id: listingId, buyer_email: buyerEmail, message });

  if (error) return { ok: false, error: friendlyDbError(error) };

  const listing = await getListing(listingId);
  const emailed = listing
    ? await notifySeller({
        listing,
        buyerEmail,
        message,
        listingUrl: `${await siteOrigin()}/item/${listingId}`,
      })
    : false;

  return { ok: true, emailed };
}
