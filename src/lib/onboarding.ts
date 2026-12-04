import "server-only";
import { siteOrigin } from "./site";
import { getStripe } from "./stripe";

/** A fresh, single-use link into Stripe's hosted onboarding for this account. */
export async function onboardingUrl(accountId: string): Promise<string> {
  const origin = await siteOrigin();
  const link = await getStripe().v2.core.accountLinks.create({
    account: accountId,
    use_case: {
      type: "account_onboarding",
      account_onboarding: {
        collection_options: { fields: "eventually_due" },
        return_url: `${origin}/sell/return?account=${accountId}`,
        refresh_url: `${origin}/sell/refresh?account=${accountId}`,
      },
    },
  });
  return link.url;
}
