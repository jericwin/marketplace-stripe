"use client";

import { useEffect, useId, useRef, useState, useTransition, type DragEvent, type FormEvent, type ReactNode } from "react";
import { ImagePlus, LoaderCircle, MapPin, RefreshCw, Tag, Trash2 } from "lucide-react";
import { unstable_rethrow } from "next/navigation";
import { createListing, type FieldErrors } from "@/app/actions";
import { CATEGORIES, findCategory, type CategorySlug } from "@/lib/categories";
import { charCount, formatPrice } from "@/lib/format";
import { ACCEPTED_TYPES, checkPhoto, uploadPhoto } from "@/lib/photo";
import { rememberEmail, rememberedEmail } from "@/lib/remembered-email";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_DESCRIPTION = 2000;

type Values = {
  title: string;
  price: string;
  category: string;
  location: string;
  description: string;
  email: string;
};

type Photo = { file: File; preview: string };
type Stage = "idle" | "uploading" | "saving";

const EMPTY: Values = { title: "", price: "", category: "", location: "", description: "", email: "" };

/** "1,200" or "$45.50" become numbers; anything else is NaN. */
function parsePrice(raw: string): number {
  const cleaned = raw.replace(/[$,\s]/g, "");
  return cleaned === "" || !/^\d+(\.\d{0,2})?$/.test(cleaned) ? Number.NaN : Number(cleaned);
}

function validate(values: Values, photo: Photo | null): FieldErrors {
  const errors: FieldErrors = {};
  const title = values.title.trim();
  const location = values.location.trim();
  const price = parsePrice(values.price);

  if (!photo) errors.image_url = "Add a photo of your item.";
  if (charCount(title) < 3) errors.title = "Give your listing a title of at least 3 characters.";
  else if (charCount(title) > 80) errors.title = "Keep the title under 80 characters.";
  if (values.price.trim() === "") errors.price = "Enter a price. Use 0 if it's free.";
  else if (Number.isNaN(price)) errors.price = "Use numbers only, with up to two decimals.";
  else if (price > 1_000_000) errors.price = "The price must be under $1,000,000.";
  if (!values.category) errors.category = "Choose a category.";
  if (charCount(location) < 2) errors.location = "Add a location, like Palo Alto, CA.";
  else if (charCount(location) > 80) errors.location = "Keep the location under 80 characters.";
  if (charCount(values.description.trim()) > MAX_DESCRIPTION) errors.description = "Keep the description under 2,000 characters.";
  if (!EMAIL.test(values.email.trim())) errors.seller_email = "Enter the email buyers should reach you at.";
  return errors;
}

export function ListingForm() {
  const id = useId();
  const [values, setValues] = useState<Values>(EMPTY);
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [stage, setStage] = useState<Stage>("idle");
  const [dragging, setDragging] = useState(false);
  const [pending, startTransition] = useTransition();
  const fileInput = useRef<HTMLInputElement>(null);
  const previewUrl = useRef<string | null>(null);
  // If saving fails after the upload, a retry reuses the uploaded photo.
  const uploaded = useRef<{ file: File; url: string } | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of browser storage
    setValues((current) => (current.email ? current : { ...current, email: rememberedEmail() }));
    return () => {
      if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
    };
  }, []);

  function set<K extends keyof Values>(key: K, value: Values[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    // Editing a field clears its error; the rest stay until the next submit.
    const errorKey = key === "email" ? "seller_email" : key;
    setErrors((current) => (current[errorKey] ? { ...current, [errorKey]: undefined } : current));
  }

  function replacePhoto(file: File | null) {
    if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
    previewUrl.current = null;

    if (!file) {
      setPhoto(null);
      return;
    }
    const problem = checkPhoto(file);
    if (problem) {
      setPhoto(null);
      setErrors((current) => ({ ...current, image_url: problem }));
      return;
    }
    previewUrl.current = URL.createObjectURL(file);
    setPhoto({ file, preview: previewUrl.current });
    setErrors((current) => ({ ...current, image_url: undefined }));
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files[0];
    if (file) replacePhoto(file);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const local = validate(values, photo);
    setErrors(local);
    setFormError(null);
    if (Object.keys(local).length || !photo) {
      const first = event.currentTarget.querySelector<HTMLElement>("[aria-invalid=true]");
      first?.focus();
      if (local.image_url) document.getElementById(`${id}-photo`)?.scrollIntoView({ block: "center", behavior: "smooth" });
      return;
    }

    startTransition(async () => {
      try {
        let imageUrl = uploaded.current?.file === photo.file ? uploaded.current.url : null;
        if (!imageUrl) {
          setStage("uploading");
          imageUrl = await uploadPhoto(photo.file);
          uploaded.current = { file: photo.file, url: imageUrl };
        }

        setStage("saving");
        rememberEmail(values.email);
        // On success the action redirects to the new listing's page.
        const result = await createListing({
          title: values.title,
          description: values.description,
          price: parsePrice(values.price),
          category: values.category as CategorySlug, // checked against the list on the server
          location: values.location,
          seller_email: values.email,
          image_url: imageUrl,
        });
        if (result && !result.ok) {
          setErrors(result.fieldErrors ?? {});
          setFormError(result.error ?? "Please fix the highlighted fields.");
        }
      } catch (error) {
        unstable_rethrow(error); // let the redirect to the new listing through
        setFormError(error instanceof Error ? error.message : "Something went wrong. Please try again.");
      } finally {
        setStage("idle");
      }
    });
  }

  const busy = pending || stage !== "idle";
  const descriptionCount = charCount(values.description);

  return (
    <div className="flex flex-1 flex-col lg:h-[calc(100dvh-3.5rem)] lg:flex-none lg:flex-row">
      <form
        onSubmit={submit}
        noValidate
        aria-busy={busy}
        className="flex w-full shrink-0 flex-col bg-surface lg:min-h-0 lg:w-[380px] lg:shadow-[1px_0_0_var(--color-hairline)]"
      >
        <div className="min-h-0 flex-1 space-y-3 p-4 lg:overflow-y-auto">
          <div>
            <p className="text-[13px] text-muted">Marketplace › Create listing</p>
            <h1 className="text-[24px] font-bold">Item for sale</h1>
          </div>

          {/* Photo */}
          <div id={`${id}-photo`}>
            <input
              ref={fileInput}
              type="file"
              accept={ACCEPTED_TYPES.join(",")}
              className="sr-only"
              tabIndex={-1}
              aria-hidden="true"
              onChange={(event) => {
                replacePhoto(event.target.files?.[0] ?? null);
                event.target.value = ""; // choosing the same file again still fires
              }}
            />
            {photo ? (
              <div className="relative overflow-hidden rounded-lg bg-black">
                {/* eslint-disable-next-line @next/next/no-img-element -- local blob preview, not an optimizable URL */}
                <img src={photo.preview} alt="Your item" className="mx-auto max-h-60 w-full object-contain" />
                <div className="absolute top-2 right-2 flex gap-2">
                  <button
                    type="button"
                    onClick={() => fileInput.current?.click()}
                    disabled={busy}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-white/90 px-2.5 text-[13px] font-semibold hover:bg-white"
                  >
                    <RefreshCw className="size-4" aria-hidden="true" /> Replace
                  </button>
                  <button
                    type="button"
                    onClick={() => replacePhoto(null)}
                    disabled={busy}
                    className="grid size-8 place-items-center rounded-lg bg-white/90 hover:bg-white"
                    aria-label="Remove photo"
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ) : (
              <div
                onDragOver={(event) => {
                  event.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={onDrop}
              >
                <button
                  type="button"
                  onClick={() => fileInput.current?.click()}
                  aria-describedby={`${id}-photo-hint`}
                  className={`flex h-44 w-full flex-col items-center justify-center rounded-lg border-2 border-dashed transition-colors ${
                    dragging
                      ? "border-accent bg-accent-wash"
                      : errors.image_url
                        ? "border-danger bg-danger-wash"
                        : "border-line bg-canvas hover:bg-hover"
                  }`}
                >
                  <span className="grid size-10 place-items-center rounded-full bg-hairline">
                    <ImagePlus className="size-5" aria-hidden="true" />
                  </span>
                  <span className="mt-2 font-semibold">Add photo</span>
                  <span className="text-[13px] text-muted">or drag and drop</span>
                </button>
              </div>
            )}
            <p id={`${id}-photo-hint`} className={`mt-1 text-[13px] ${errors.image_url ? "text-danger" : "text-muted"}`}>
              {errors.image_url ?? "JPG, PNG, WebP or GIF. Large photos are resized for you."}
            </p>
          </div>

          <Field label="Title" error={errors.title} htmlFor={`${id}-title`}>
            <input
              id={`${id}-title`}
              value={values.title}
              onChange={(event) => set("title", event.target.value)}
              maxLength={80}
              autoComplete="off"
              aria-invalid={Boolean(errors.title)}
              className={INPUT}
            />
          </Field>

          <Field label="Price" error={errors.price} htmlFor={`${id}-price`}>
            <div className="flex items-center">
              <span className="pr-0.5 text-muted" aria-hidden="true">
                $
              </span>
              <input
                id={`${id}-price`}
                value={values.price}
                onChange={(event) => set("price", event.target.value)}
                inputMode="decimal"
                maxLength={12}
                autoComplete="off"
                aria-invalid={Boolean(errors.price)}
                aria-describedby={`${id}-price-hint`}
                className={INPUT}
              />
            </div>
          </Field>
          {!errors.price && (
            <p id={`${id}-price-hint`} className="-mt-2 text-[13px] text-muted">
              Enter 0 to list it under Free.
            </p>
          )}

          <Field label="Category" error={errors.category} htmlFor={`${id}-category`}>
            <select
              id={`${id}-category`}
              value={values.category}
              onChange={(event) => set("category", event.target.value)}
              aria-invalid={Boolean(errors.category)}
              className={`${INPUT} -ml-1 cursor-pointer`}
            >
              <option value="" disabled>
                Choose a category
              </option>
              {CATEGORIES.map(({ slug, label }) => (
                <option key={slug} value={slug}>
                  {label}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Location" error={errors.location} htmlFor={`${id}-location`}>
            <input
              id={`${id}-location`}
              value={values.location}
              onChange={(event) => set("location", event.target.value)}
              placeholder="City, State"
              maxLength={80}
              autoComplete="address-level2"
              aria-invalid={Boolean(errors.location)}
              className={INPUT}
            />
          </Field>

          <Field
            label="Description"
            error={errors.description}
            htmlFor={`${id}-description`}
            aside={
              descriptionCount > MAX_DESCRIPTION - 200 ? (
                <span className={descriptionCount > MAX_DESCRIPTION ? "text-danger" : ""}>
                  {descriptionCount}/{MAX_DESCRIPTION}
                </span>
              ) : (
                "Optional"
              )
            }
          >
            <textarea
              id={`${id}-description`}
              value={values.description}
              onChange={(event) => set("description", event.target.value)}
              rows={5}
              placeholder="Condition, size, what's included, pickup details…"
              aria-invalid={Boolean(errors.description)}
              className={`${INPUT} resize-y`}
            />
          </Field>

          <Field label="Your email" error={errors.seller_email} htmlFor={`${id}-email`}>
            <input
              id={`${id}-email`}
              type="email"
              value={values.email}
              onChange={(event) => set("email", event.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
              inputMode="email"
              maxLength={254}
              aria-invalid={Boolean(errors.seller_email)}
              className={INPUT}
            />
          </Field>
          {!errors.seller_email && (
            <p className="-mt-2 text-[13px] text-muted">Buyers&apos; messages are sent to this address.</p>
          )}
        </div>

        <div className="sticky bottom-0 border-t border-hairline bg-surface p-4">
          {formError && (
            <p role="alert" className="mb-3 rounded-lg bg-danger-wash px-3 py-2 text-[13px] text-danger">
              {formError}
            </p>
          )}
          <button
            type="submit"
            disabled={busy}
            className="flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-accent font-semibold text-white hover:bg-accent-hover disabled:cursor-wait disabled:opacity-70"
          >
            {busy && <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />}
            {stage === "uploading" ? "Uploading photo…" : busy ? "Publishing…" : "Publish"}
          </button>
        </div>
      </form>

      <Preview values={values} photo={photo} />
    </div>
  );
}

const INPUT = "block w-full bg-transparent py-0.5 text-[15px] placeholder:text-faint focus:outline-none";

function Field({
  label,
  htmlFor,
  error,
  aside,
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div>
      <div
        className={`rounded-lg border px-3 pt-1.5 pb-1.5 transition-shadow focus-within:border-accent focus-within:ring-1 focus-within:ring-accent ${
          error ? "border-danger" : "border-line"
        }`}
      >
        <div className="flex justify-between gap-2 text-[13px] text-muted">
          <label htmlFor={htmlFor}>{label}</label>
          {aside && <span>{aside}</span>}
        </div>
        {children}
      </div>
      {error && <p className="mt-1 text-[13px] text-danger">{error}</p>}
    </div>
  );
}

/** Shows the listing roughly as buyers will see it, filled in as you type. */
function Preview({ values, photo }: { values: Values; photo: Photo | null }) {
  const price = parsePrice(values.price);
  const category = findCategory(values.category);
  const location = values.location.trim();

  return (
    <section aria-label="Preview" className="hidden flex-1 overflow-y-auto p-6 lg:block">
      <div className="mx-auto flex h-full max-h-[720px] max-w-[980px] flex-col rounded-xl bg-surface p-4 shadow-raised">
        <h2 className="text-[17px] font-semibold">Preview</h2>
        <div className="mt-3 flex min-h-0 flex-1 overflow-hidden rounded-lg border border-hairline">
          <div className="relative flex flex-1 items-center justify-center overflow-hidden bg-canvas">
            {photo ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element -- local blob preview */}
                <img src={photo.preview} alt="" className="absolute inset-0 size-full scale-110 object-cover opacity-50 blur-2xl" />
                <div className="absolute inset-0 bg-black/60" />
                {/* eslint-disable-next-line @next/next/no-img-element -- local blob preview */}
                <img src={photo.preview} alt="" className="relative max-h-full max-w-full object-contain" />
              </>
            ) : (
              <div className="max-w-xs px-6 text-center">
                <p className="text-[20px] font-bold text-muted">Your listing preview</p>
                <p className="mt-1 text-muted">As you create your listing, you can see how it will appear to buyers.</p>
              </div>
            )}
          </div>

          <div className="w-[300px] shrink-0 overflow-y-auto p-4">
            <p className={`text-[22px] leading-tight font-bold break-words ${values.title.trim() ? "" : "text-faint"}`}>
              {values.title.trim() || "Title"}
            </p>
            <p className={`mt-1 text-[17px] font-semibold ${Number.isNaN(price) ? "text-faint" : ""}`}>
              {Number.isNaN(price) ? "Price" : formatPrice(price)}
            </p>
            <p className="mt-1 text-[13px] text-muted">Listed just now{location ? ` in ${location}` : ""}</p>

            <div className="mt-4 border-t border-hairline pt-3">
              <p className="font-semibold">Details</p>
              <p className="mt-2 flex items-center gap-2 text-[13px]">
                <Tag className="size-4 text-muted" aria-hidden="true" />
                {category ? category.label : <span className="text-faint">Category</span>}
              </p>
              <p className="mt-1 flex items-center gap-2 text-[13px]">
                <MapPin className="size-4 text-muted" aria-hidden="true" />
                {location || <span className="text-faint">Location</span>}
              </p>
              <p className={`mt-3 text-[13px] break-words whitespace-pre-line ${values.description.trim() ? "" : "text-faint"}`}>
                {values.description.trim() || "Description will appear here."}
              </p>
            </div>

            <div className="mt-4 border-t border-hairline pt-3">
              <p className="font-semibold">Seller information</p>
              <p className="mt-2 truncate text-[13px] text-muted">{values.email.trim() || "you@example.com"}</p>
            </div>

            <div className="mt-4 grid h-9 place-items-center rounded-lg bg-accent/40 font-semibold text-white" aria-hidden="true">Message</div>
          </div>
        </div>
      </div>
    </section>
  );
}
