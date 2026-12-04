import "server-only";
import nodemailer from "nodemailer";
import { formatPrice } from "./format";
import type { Listing } from "./listings";

const user = process.env.GMAIL_USER;
const pass = process.env.GMAIL_APP_PASSWORD;

export const emailEnabled = Boolean(user && pass);

const transport = emailEnabled
  ? nodemailer.createTransport({ service: "gmail", auth: { user, pass } })
  : null;

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/**
 * Tells the seller someone wrote to them. Reply-To is the buyer, so the seller
 * answers by simply replying to the email.
 */
export async function notifySeller(options: {
  listing: Listing;
  buyerEmail: string;
  message: string;
  listingUrl: string;
}): Promise<boolean> {
  if (!transport) return false;

  const { listing, buyerEmail, message, listingUrl } = options;
  const price = formatPrice(listing.price);

  const text = [
    `Someone is interested in your listing "${listing.title}" (${price}).`,
    "",
    message,
    "",
    `Reply to this email to answer them. Your reply goes to ${buyerEmail}.`,
    "",
    `View your listing: ${listingUrl}`,
  ].join("\n");

  const html = `
<div style="font-family:system-ui,-apple-system,'Segoe UI',Helvetica,Arial,sans-serif;color:#050505;max-width:520px">
  <p style="margin:0 0 12px">Someone is interested in your listing
    <a href="${escapeHtml(listingUrl)}" style="color:#0866ff;font-weight:600;text-decoration:none">${escapeHtml(listing.title)}</a>
    (${escapeHtml(price)}).</p>
  <blockquote style="margin:0 0 16px;padding:12px 16px;background:#f0f2f5;border-radius:12px;white-space:pre-wrap">${escapeHtml(message)}</blockquote>
  <p style="margin:0 0 4px">Reply to this email to answer them. Your reply goes to
    <a href="mailto:${escapeHtml(buyerEmail)}" style="color:#0866ff">${escapeHtml(buyerEmail)}</a>.</p>
  <p style="margin:16px 0 0;color:#65676b;font-size:13px">Sent by Marketplace because a buyer messaged you about your listing.</p>
</div>`;

  try {
    await transport.sendMail({
      from: { name: "Marketplace", address: user! },
      to: listing.seller_email,
      replyTo: buyerEmail,
      subject: `New message about "${listing.title}"`,
      text,
      html,
    });
    return true;
  } catch (error) {
    console.error("Seller notification failed:", error);
    return false;
  }
}

/** Tells the seller their item sold and was paid for through Stripe. */
export async function notifySale(options: { listing: Listing; amount: number; buyerEmail: string | null }): Promise<boolean> {
  if (!transport) return false;

  const { listing, amount, buyerEmail } = options;
  const total = formatPrice(amount / 100);
  const buyer = buyerEmail ? ` Reply to this email to arrange pickup with the buyer (${buyerEmail}).` : "";

  const text = [
    `Good news: "${listing.title}" sold for ${total}.`,
    "",
    `The payment went to your Stripe account, minus the marketplace's 10% fee. The listing is now marked Sold.${buyer}`,
  ].join("\n");

  const html = `
<div style="font-family:system-ui,-apple-system,'Segoe UI',Helvetica,Arial,sans-serif;color:#050505;max-width:520px">
  <p style="margin:0 0 12px;font-size:17px"><strong>${escapeHtml(listing.title)}</strong> sold for <strong>${escapeHtml(total)}</strong>.</p>
  <p style="margin:0 0 12px">The payment went to your Stripe account, minus the marketplace's 10% fee. The listing is now marked Sold.</p>
  ${buyerEmail ? `<p style="margin:0">Reply to this email to arrange pickup with the buyer (<a href="mailto:${escapeHtml(buyerEmail)}" style="color:#0866ff">${escapeHtml(buyerEmail)}</a>).</p>` : ""}
</div>`;

  try {
    await transport.sendMail({
      from: { name: "Marketplace", address: user! },
      to: listing.seller_email,
      ...(buyerEmail ? { replyTo: buyerEmail } : {}),
      subject: `Sold: "${listing.title}"`,
      text,
      html,
    });
    return true;
  } catch (error) {
    console.error("Sale notification failed:", error);
    return false;
  }
}
