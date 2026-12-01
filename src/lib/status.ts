import type { SupabaseClient } from "@supabase/supabase-js";
import type { Dog, DogStatus, Walk } from "@/lib/types";
import { dayKey, formatTime, nowMs } from "@/lib/format";

export function computeDogStatus(
  dog: Dog,
  walks: Walk[],
  now: number = nowMs(),
): DogStatus {
  const inProgress = walks.find((w) => w.status === "in_progress") ?? null;
  const completed = walks
    .filter((w) => w.status === "completed" && w.ended_at)
    .sort((a, b) => +new Date(b.ended_at!) - +new Date(a.ended_at!));
  const lastWalk = completed[0] ?? null;
  const nextAllowedAt = lastWalk
    ? new Date(+new Date(lastWalk.ended_at!) + dog.cooldown_minutes * 60000)
    : null;
  const today = dayKey(new Date(now));
  const usedTodayMinutes = completed
    .filter((w) => dayKey(w.started_at) === today)
    .reduce((s, w) => s + (w.billable_minutes ?? 0), 0);
  const remainingTodayMinutes = Math.max(0, dog.max_minutes_per_day - usedTodayMinutes);

  let reason: string | null = null;
  if (inProgress) reason = "Hay un paseo en curso";
  else if (nextAllowedAt && now < +nextAllowedAt)
    reason = `En espera hasta las ${formatTime(nextAllowedAt)}`;
  else if (remainingTodayMinutes <= 0) reason = "Límite diario alcanzado";

  return {
    inProgress,
    lastWalk,
    nextAllowedAt,
    usedTodayMinutes,
    remainingTodayMinutes,
    canWalk: reason === null,
    reason,
  };
}

/** Carga paseos recientes por perro y calcula su estado. */
export async function loadDogStatuses(
  supabase: SupabaseClient,
  dogs: Dog[],
): Promise<Record<string, DogStatus>> {
  const entries = await Promise.all(
    dogs.map(async (dog) => {
      const { data } = await supabase
        .from("walks")
        .select("*")
        .eq("dog_id", dog.id)
        .in("status", ["in_progress", "completed"])
        .order("started_at", { ascending: false })
        .limit(40);
      return [dog.id, computeDogStatus(dog, (data ?? []) as Walk[])] as const;
    }),
  );
  return Object.fromEntries(entries);
}

export async function signUrls(
  supabase: SupabaseClient,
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
