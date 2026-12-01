import type { SupabaseClient } from "@supabase/supabase-js";
import { compressImage } from "@/lib/image";

/** Comprime y sube una foto JPEG. Tolera que el archivo ya exista (reintentos). */
export async function uploadPhoto(
  supabase: SupabaseClient,
  bucket: string,
  path: string,
  file: File,
): Promise<void> {
  const blob = await compressImage(file, 1280, 0.8);
  const { error } = await supabase.storage
    .from(bucket)
    .upload(path, blob, { contentType: "image/jpeg", upsert: false });
  if (error && !/already exists|duplicate/i.test(error.message)) throw error;
}
