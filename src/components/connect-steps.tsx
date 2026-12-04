import { BadgeDollarSign, ShieldCheck, ShoppingBag } from "lucide-react";
import { PLATFORM_FEE_PERCENT } from "@/lib/fees";

const STEPS = [
  {
    icon: ShieldCheck,
    title: "Set up payouts with Stripe",
    text: "Stripe verifies who you are and where to send your money. It takes a few minutes and we never see your bank details.",
  },
  {
    icon: ShoppingBag,
    title: "Buyers tap Buy Now",
    text: "Your listings get a Buy Now button. Buyers pay by card on Stripe's secure checkout.",
  },
  {
    icon: BadgeDollarSign,
    title: "You get paid",
    text: `The payment goes to your Stripe account, minus a ${PLATFORM_FEE_PERCENT}% marketplace fee. The listing is marked Sold automatically.`,
  },
];

export function ConnectSteps() {
  return (
    <ol className="space-y-4">
      {STEPS.map(({ icon: Icon, title, text }) => (
        <li key={title} className="flex gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-accent-wash text-accent">
            <Icon className="size-5" aria-hidden="true" />
          </span>
          <div>
            <p className="font-semibold">{title}</p>
            <p className="text-[13px] text-muted">{text}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
