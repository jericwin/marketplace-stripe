import { getSupabase, PHOTO_BUCKET } from "./supabase";

export const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // matches the bucket's limit
const MAX_SOURCE_BYTES = 20 * 1024 * 1024; // phone photos get shrunk below the limit
const MAX_EDGE = 1600;

const EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

/** Returns a reason the file can't be used, or null when it is fine. */
export function checkPhoto(file: File): string | null {
  if (!ACCEPTED_TYPES.includes(file.type)) return "Photos must be JPG, PNG, WebP or GIF.";
  if (file.type === "image/gif" && file.size > MAX_UPLOAD_BYTES) return "GIFs must be 5 MB or smaller.";
  if (file.size > MAX_SOURCE_BYTES) return "That photo is too large. Please choose one under 20 MB.";
  return null;
}

/**
 * Shrinks a photo to at most 1600px on its longest side and re-encodes it as JPEG.
 * Re-encoding drops EXIF data, so a phone photo's GPS location is never published.
 * GIFs are uploaded untouched.
 */
async function shrink(file: File): Promise<Blob> {
  if (file.type === "image/gif") return file;

  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas is not available.");

  context.fillStyle = "#ffffff"; // transparent PNGs get white, not black
  context.fillRect(0, 0, width, height);
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Could not process the photo."))),
      "image/jpeg",
      0.85,
    ),
  );
}

/** Uploads a listing photo to Supabase Storage and returns its public URL. */
export async function uploadPhoto(file: File): Promise<string> {
  let blob: Blob = file;
  try {
    blob = await shrink(file);
  } catch {
    // Fall back to the original; the size check below still applies.
  }
  if (blob.size > MAX_UPLOAD_BYTES) throw new Error("That photo is over 5 MB even after resizing.");

  const contentType = blob.type || file.type;
  const path = `${new Date().toISOString().slice(0, 10)}/${crypto.randomUUID()}.${EXTENSIONS[contentType] ?? "jpg"}`;

  const supabase = getSupabase();
  const { error } = await supabase.storage
    .from(PHOTO_BUCKET)
    .upload(path, blob, { contentType, cacheControl: "31536000", upsert: false });
  if (error) throw new Error(`The photo couldn't be uploaded: ${error.message}`);

  return supabase.storage.from(PHOTO_BUCKET).getPublicUrl(path).data.publicUrl;
}
