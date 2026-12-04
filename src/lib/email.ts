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
