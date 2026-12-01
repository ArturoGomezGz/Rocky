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

export const PROOF_ACCEPT = "image/*,application/pdf";

/** Ruta en payment-proofs: `{dog_id}/{uuid}/comprobante.ext` (primer segmento = dog_id, exigido por RLS). */
export function proofPath(dogId: string, folder: string, ext: "jpg" | "pdf"): string {
  return `${dogId}/${folder}/comprobante.${ext}`;
}

export function isPdfPath(path: string | null | undefined): boolean {
  return !!path && /\.pdf$/i.test(path);
}

/** Sube el comprobante (imágenes se comprimen a JPEG; PDF tal cual). Devuelve la ruta. Tolera reintentos. */
export async function uploadProof(
  supabase: SupabaseClient<Database>,
  dogId: string,
  folder: string,
  file: File,
): Promise<string> {
  const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
  const body: Blob = isPdf ? file : await compressImage(file, 1600, 0.82);
  if (body.size > MAX_PHOTO_BYTES) throw new Error("Payload too large");
  const path = proofPath(dogId, folder, isPdf ? "pdf" : "jpg");
  const { error } = await supabase.storage
    .from("payment-proofs")
    .upload(path, body, { contentType: isPdf ? "application/pdf" : "image/jpeg", upsert: false });
  if (error && !/already exists|duplicate/i.test(error.message)) throw error;
  return path;
}

/**
 * Marca paseos como pagados con comprobante opcional. Sin comprobante: una sola llamada.
 * Con comprobante: un grupo por perro (la ruta debe empezar con el dog_id de los paseos).
 */
export async function payWalks(
  supabase: SupabaseClient<Database>,
  items: { id: string; dogId: string }[],
  file: File | null,
  folder: string,
): Promise<void> {
  if (!file) {
    const { error } = await supabase.rpc("mark_walks_paid", { p_walks: items.map((i) => i.id) });
    if (error) throw error;
    return;
  }
  const byDog = new Map<string, string[]>();
  for (const i of items) byDog.set(i.dogId, [...(byDog.get(i.dogId) ?? []), i.id]);
  for (const [dogId, ids] of byDog) {
    const path = await uploadProof(supabase, dogId, folder, file);
    const { error } = await supabase.rpc("mark_walks_paid", { p_walks: ids, p_proof_path: path });
    if (error) throw error;
  }
}
