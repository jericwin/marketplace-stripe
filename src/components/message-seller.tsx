"use client";

import { useEffect, useId, useState, useTransition, type FormEvent } from "react";
import { CircleCheck, MessageCircle } from "lucide-react";
import { sendMessage, type FieldErrors } from "@/app/actions";
import { charCount } from "@/lib/format";
import { rememberEmail, rememberedEmail } from "@/lib/remembered-email";

const QUICK_REPLIES = [
  "Hi, is this still available?",
  "Is the price negotiable?",
  "When can I pick it up?",
  "Can you send more photos?",
];
const MAX_MESSAGE = 1000;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Sent = { message: string; emailed: boolean };

export function MessageSeller({ listingId }: { listingId: string }) {
  const id = useId();
  const [message, setMessage] = useState(QUICK_REPLIES[0]);
  const [email, setEmail] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [sent, setSent] = useState<Sent[]>([]);
  const [pending, startTransition] = useTransition();

  // localStorage only exists in the browser, so fill this in after hydration.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of browser storage
    setEmail((current) => current || rememberedEmail());
  }, []);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = message.trim();
    const address = email.trim();

    const local: FieldErrors = {};
    if (!text) local.message = "Write a message to the seller.";
    else if (charCount(text) > MAX_MESSAGE) local.message = "Keep your message under 1,000 characters.";
    if (!EMAIL.test(address)) local.buyerEmail = "Enter your email so the seller can reply.";
    setErrors(local);
    setFormError(null);
    if (Object.keys(local).length) return;

    startTransition(async () => {
      const result = await sendMessage({ listingId, buyerEmail: address, message: text }).catch(() => null);
      if (!result) {
        setFormError("Your message couldn't be sent. Check your connection and try again.");
        return;
      }
      if (!result.ok) {
        setErrors(result.fieldErrors ?? {});
        setFormError(result.error ?? null);
        return;
      }
      rememberEmail(address);
      setSent((previous) => [...previous, { message: text, emailed: result.emailed }]);
      setMessage("");
    });
  }

  const count = charCount(message);
  const last = sent.at(-1);

  return (
    <section aria-labelledby={`${id}-title`} className="rounded-lg bg-surface p-4 shadow-card">
      <h2 id={`${id}-title`} className="flex items-center gap-2 text-[17px] font-semibold">
        <MessageCircle className="size-5 text-accent" aria-hidden="true" />
        {sent.length ? "Message sent" : "Send seller a message"}
      </h2>

      {sent.length > 0 && (
        <div className="mt-3 space-y-2" aria-live="polite">
          {sent.map((item, index) => (
            <p
              key={index}
              className="ml-auto w-fit max-w-[85%] rounded-[18px] bg-accent px-3 py-2 break-words whitespace-pre-line text-white"
            >
              {item.message}
            </p>
          ))}
          {last && (
            <p className="flex items-start gap-1.5 text-[13px] text-muted">
              <CircleCheck className="mt-px size-4 shrink-0 text-success" aria-hidden="true" />
              {last.emailed
                ? `Saved and emailed to the seller. Replies will go to ${email.trim().toLowerCase()}.`
                : "Saved for the seller. They'll reply to the email you gave."}
            </p>
          )}
        </div>
      )}

      <form onSubmit={submit} noValidate className="mt-3">
        {sent.length === 0 && (
          <div className="no-scrollbar -mx-4 mb-3 flex gap-2 overflow-x-auto px-4" role="group" aria-label="Quick messages">
            {QUICK_REPLIES.map((reply) => (
              <button
                key={reply}
                type="button"
                onClick={() => setMessage(reply)}
                aria-pressed={message === reply}
                className="h-8 shrink-0 rounded-full border border-line px-3 text-[13px] font-semibold whitespace-nowrap hover:bg-hover aria-pressed:border-accent aria-pressed:bg-accent-wash aria-pressed:text-accent"
              >
                {reply}
              </button>
            ))}
          </div>
        )}

        <label htmlFor={`${id}-message`} className="sr-only">
          Message
        </label>
        <textarea
          id={`${id}-message`}
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          rows={3}
          placeholder={sent.length ? "Send another message" : "Write a message"}
          aria-invalid={Boolean(errors.message)}
          aria-describedby={errors.message ? `${id}-message-error` : undefined}
          className="block w-full resize-none rounded-lg bg-canvas px-3 py-2 placeholder:text-muted focus:bg-surface focus:ring-2 focus:ring-accent focus:outline-none aria-invalid:ring-2 aria-invalid:ring-danger"
        />
        <div className="mt-1 flex justify-between gap-3 text-[13px]">
          <span id={`${id}-message-error`} className="text-danger">
            {errors.message}
          </span>
          {count > MAX_MESSAGE - 100 && (
            <span className={count > MAX_MESSAGE ? "text-danger" : "text-muted"}>
              {count}/{MAX_MESSAGE}
            </span>
          )}
        </div>

        <label htmlFor={`${id}-email`} className="mt-2 block text-[13px] font-semibold text-muted">
          Your email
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
          aria-invalid={Boolean(errors.buyerEmail)}
          aria-describedby={`${id}-email-hint`}
          className="mt-1 block h-10 w-full rounded-lg bg-canvas px-3 placeholder:text-muted focus:bg-surface focus:ring-2 focus:ring-accent focus:outline-none aria-invalid:ring-2 aria-invalid:ring-danger"
        />
        <p id={`${id}-email-hint`} className={`mt-1 text-[13px] ${errors.buyerEmail ? "text-danger" : "text-muted"}`}>
          {errors.buyerEmail ?? "Only shared with this seller, so they can reply."}
        </p>

        {formError && (
          <p role="alert" className="mt-3 rounded-lg bg-danger-wash px-3 py-2 text-[13px] text-danger">
            {formError}
          </p>
        )}

        <button
          type="submit"
          disabled={pending}
          className="mt-3 h-9 w-full rounded-lg bg-accent font-semibold text-white hover:bg-accent-hover disabled:cursor-wait disabled:opacity-60"
        >
          {pending ? "Sending…" : "Send"}
        </button>
      </form>
    </section>
  );
}
