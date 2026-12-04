"use client";

import { useEffect, useId, useState, useTransition, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { CircleCheck, LoaderCircle } from "lucide-react";
import { unstable_rethrow } from "next/navigation";
import { connectSeller } from "@/app/stripe-actions";
import { rememberEmail, rememberedEmail } from "@/lib/remembered-email";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function ConnectForm() {
  const id = useId();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState(searchParams.get("email") ?? "");
  const [error, setError] = useState<string | null>(null);
  const [connected, setConnected] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of browser storage
    setEmail((current) => current || rememberedEmail());
  }, []);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const address = email.trim();
    setConnected(null);
    if (!EMAIL.test(address)) {
      setError("Enter the email you used on your listings.");
      return;
    }
    setError(null);

    startTransition(async () => {
      try {
        rememberEmail(address);
        const result = await connectSeller({ email: address }); // redirects to Stripe unless already connected
        if (!result) return;
        if (result.ok) setConnected(result.email);
        else setError(result.error);
      } catch (caught) {
        unstable_rethrow(caught);
        setError("Something went wrong. Please try again.");
      }
    });
  }

  if (connected) {
    return (
      <div role="status" className="rounded-lg bg-[#e7f6ec] p-4 text-[#1b5e33]">
        <p className="flex items-center gap-2 font-semibold">
          <CircleCheck className="size-5" aria-hidden="true" />
          {connected} is already connected
        </p>
        <p className="mt-1 text-[13px]">
          Your listings with this email show a Buy Now button. To see payments or change your bank account, sign in to Stripe Express at{" "}
          <a href="https://connect.stripe.com/express_login" className="font-semibold underline" target="_blank" rel="noreferrer">
            connect.stripe.com/express_login
          </a>
          .
        </p>
        <button type="button" onClick={() => setConnected(null)} className="mt-3 text-[13px] font-semibold underline">
          Use a different email
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate>
      <label htmlFor={`${id}-email`} className="block text-[13px] font-semibold text-muted">
        Email on your listings
      </label>
      <input
        id={`${id}-email`}
        type="email"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        autoComplete="email"
        inputMode="email"
        placeholder="you@example.com"
        maxLength={254}
        aria-invalid={Boolean(error)}
        aria-describedby={`${id}-hint`}
        className="mt-1 block h-11 w-full rounded-lg border border-line px-3 placeholder:text-faint focus:border-accent focus:ring-1 focus:ring-accent focus:outline-none aria-invalid:border-danger"
      />
      <p id={`${id}-hint`} className={`mt-1 text-[13px] ${error ? "text-danger" : "text-muted"}`}>
        {error ?? "Every listing posted with this email gets a Buy Now button once you're set up."}
      </p>
      <button
        type="submit"
        disabled={pending}
        className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#635bff] font-semibold text-white hover:bg-[#5249e8] disabled:cursor-wait disabled:opacity-70"
      >
        {pending && <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />}
        {pending ? "Opening Stripe…" : "Connect with Stripe"}
      </button>
    </form>
  );
}
