import { NextResponse, type NextRequest } from "next/server";
import { onboardingUrl } from "@/lib/onboarding";
import { refreshSeller } from "@/lib/sellers";

/** Stripe sends sellers here when an onboarding link has expired; hand them a fresh one. */
export async function GET(request: NextRequest) {
  const account = request.nextUrl.searchParams.get("account") ?? "";
  if (!/^acct_[A-Za-z0-9]+$/.test(account)) return NextResponse.redirect(new URL("/sell", request.url));

  const seller = await refreshSeller(account);
  if (!seller) return NextResponse.redirect(new URL("/sell", request.url));
  if (seller.card_payments === "active") {
    return NextResponse.redirect(new URL(`/sell/return?account=${account}`, request.url));
  }
  return NextResponse.redirect(await onboardingUrl(account));
}
