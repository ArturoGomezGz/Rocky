import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { compressImage } from "@/lib/image";

export const MAX_PHOTO_BYTES = 5 * 1024 * 1024; // límite del bucket (5 MB)

/** Ruta en walk-photos: `{dog_id}/{walk_folder}/start.jpg|end.jpg` (primer segmento = dog_id, exigido por RLS). */
export function walkPhotoPath(dogId: string, folder: string, kind: "start" | "end"): string {
  return `${dogId}/${folder}/${kind}.jpg`;
}

/** Comprime a JPEG (≤ 1280 px) y sube. Tolera que el archivo ya exista (reintentos). */
export async function uploadPhoto(
  supabase: SupabaseClient<Database>,
  bucket: "walk-photos" | "dog-photos",
  path: string,
  file: File,
): Promise<void> {
  const blob = await compressImage(file, 1280, 0.8);
  if (blob.size > MAX_PHOTO_BYTES) throw new Error("Payload too large");
  const { error } = await supabase.storage
    .from(bucket)
    .upload(path, blob, { contentType: "image/jpeg", upsert: false });
  if (error && !/already exists|duplicate/i.test(error.message)) throw error;
}
