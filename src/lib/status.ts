import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import type { DogStatus, DogStatusRaw, Member } from "@/lib/types";
import { formatTime } from "@/lib/format";

type Supa = SupabaseClient<Database>;

/** Estado del perro vía RPC get_dog_status (la lógica vive en Postgres). */
export async function getDogStatus(supabase: Supa, dogId: string): Promise<DogStatus | null> {
  const { data, error } = await supabase.rpc("get_dog_status", { p_dog: dogId });
  if (error || !data) return null;
  const s = data as unknown as DogStatusRaw;
  let reason: string | null = null;
  if (s.active_walk) reason = "Hay un paseo en curso";
  else if (s.cooldown_active && s.next_allowed_at)
    reason = `En espera hasta las ${formatTime(s.next_allowed_at)}`;
  else if (s.remaining_minutes_today <= 0) reason = "Límite diario alcanzado";
  else if (!s.can_walk) reason = "No se puede pasear ahora";
  return { ...s, reason };
}

export async function loadDogStatuses(
  supabase: Supa,
  dogIds: string[],
): Promise<Record<string, DogStatus | null>> {
  const entries = await Promise.all(
    dogIds.map(async (id) => [id, await getDogStatus(supabase, id)] as const),
  );
  return Object.fromEntries(entries);
}

/** Miembros del perro (nombres sin CLABE/teléfono) vía RPC get_dog_members. */
export async function getDogMembers(supabase: Supa, dogId: string): Promise<Member[]> {
  const { data } = await supabase.rpc("get_dog_members", { p_dog: dogId });
  return (data ?? []) as Member[];
}

export async function signUrls(
  supabase: Supa,
  bucket: string,
  paths: (string | null | undefined)[],
): Promise<Record<string, string>> {
  const unique = [...new Set(paths.filter((p): p is string => !!p))];
  if (unique.length === 0) return {};
  const { data } = await supabase.storage.from(bucket).createSignedUrls(unique, 3600);
  const out: Record<string, string> = {};
  data?.forEach((d) => {
    if (d.path && d.signedUrl) out[d.path] = d.signedUrl;
  });
  return out;
}
