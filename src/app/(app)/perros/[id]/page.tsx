import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { computeDogStatus, signUrls } from "@/lib/status";
import {
  formatDateTime,
  formatDistance,
  formatDuration,
  formatMoney,
  monthKey,
  nowMs,
  timeAgo,
} from "@/lib/format";
import { Badge, DogAvatar, PageHeader, Thumb } from "@/components/ui";
import PayActions from "@/components/PayActions";
import type { Balance, Dog, Walk } from "@/lib/types";

type WalkRow = Walk & { walker: { full_name: string; clabe: string | null } | null };

export default async function DogPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data } = await supabase.from("dogs").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const dog = data as Dog;
  const isOwner = dog.owner_id === user?.id;

  const [{ data: walksData }, { data: balData }, { data: ct }, { data: me }] = await Promise.all([
    supabase
      .from("walks")
      .select("*, walker:profiles!walker_id(full_name, clabe)")
      .eq("dog_id", id)
      .order("started_at", { ascending: false })
      .limit(60),
    supabase.from("walker_balances").select("*").eq("dog_id", id),
    supabase.from("dog_caretakers").select("user_id, status").eq("dog_id", id),
    supabase.from("dog_caretakers").select("status").eq("dog_id", id).eq("user_id", user?.id ?? "").maybeSingle(),
  ]);
  const walks = (walksData ?? []) as unknown as WalkRow[];
  const balances = (balData ?? []) as Balance[];
  const isCaretaker = me?.status === "active";
  void ct;

  const status = computeDogStatus(dog, walks);
  const names: Record<string, string> = {};
  walks.forEach((w) => {
    if (w.walker) names[w.walker_id] = w.walker.full_name;
  });
  const clabes: Record<string, string | null> = {};
  walks.forEach((w) => {
    if (w.walker) clabes[w.walker_id] = w.walker.clabe;
  });
  const nameOf = (wid: string) => (wid === user?.id ? "Tú" : (names[wid] ?? "Cuidador"));

  const thisMonth = monthKey(new Date(nowMs()));
  const spent = walks
    .filter((w) => w.status === "completed" && monthKey(w.started_at) === thisMonth)
    .reduce((s, w) => s + (w.amount_cents ?? 0), 0);

  const urls = await signUrls(
    supabase,
    "walk-photos",
    walks.flatMap((w) => [w.start_photo_path, w.end_photo_path]),
  );
  const dogUrls = await signUrls(supabase, "dog-photos", [dog.photo_path]);

  const history = walks.filter((w) => w.status !== "cancelled");
  const mineInProgress = status.inProgress && status.inProgress.walker_id === user?.id;

  return (
    <>
      <PageHeader
        title={dog.name}
        back="/"
        right={
          isOwner ? (
            <Link href={`/perros/${id}/ajustes`} className="btn-secondary btn-sm">
              Ajustes
            </Link>
          ) : undefined
        }
      />

      <section className="card space-y-3">
        <div className="flex items-center gap-3">
          <DogAvatar url={dog.photo_path ? dogUrls[dog.photo_path] : null} name={dog.name} size={72} />
          <div className="min-w-0 flex-1 text-sm text-stone-700">
            <p>
              {status.inProgress
                ? `Paseando ahora (${nameOf(status.inProgress.walker_id)})`
                : status.lastWalk?.ended_at
                  ? `Último paseo ${timeAgo(status.lastWalk.ended_at)}`
                  : "Sin paseos todavía"}
            </p>
            <p>
              Hoy: {status.usedTodayMinutes} / {dog.max_minutes_per_day} min
            </p>
            <p>
              {formatMoney(dog.rate_cents_per_minute)}/min · mín {dog.min_minutes} · máx{" "}
              {dog.max_minutes_per_walk} min
            </p>
          </div>
        </div>
        {dog.notes && <p className="rounded-xl bg-stone-50 p-3 text-sm">{dog.notes}</p>}

        {mineInProgress ? (
          <Link href={`/paseo/${status.inProgress!.id}`} className="btn-primary w-full">
            Continuar paseo en curso
          </Link>
        ) : isCaretaker ? (
          status.canWalk ? (
            <Link href={`/paseo/nuevo?perro=${id}`} className="btn-primary w-full">
              🐕 Iniciar paseo
            </Link>
          ) : (
            <div>
              <button className="btn-primary w-full" disabled>
                Iniciar paseo
              </button>
              <p className="mt-1 text-center text-sm text-amber-700">{status.reason}</p>
            </div>
          )
        ) : isOwner ? (
          <p className="text-sm text-stone-500">
            Los paseos los inician tus cuidadores. Invítalos desde Ajustes.
          </p>
        ) : null}
      </section>

      {dog.monthly_budget_cents != null && (
        <section className="card mt-4">
          <div className="flex justify-between text-sm">
            <span className="font-medium">Bolsa del mes</span>
            <span>
              {formatMoney(spent)} / {formatMoney(dog.monthly_budget_cents)}
            </span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-stone-100">
            <div
              className={`h-full ${spent > dog.monthly_budget_cents ? "bg-red-500" : "bg-brand"}`}
              style={{
                width: `${Math.min(100, dog.monthly_budget_cents ? (spent / dog.monthly_budget_cents) * 100 : 0)}%`,
              }}
            />
          </div>
          <p className="hint">Informativa: no es dinero real.</p>
        </section>
      )}

      <section className="card mt-4">
        <h2 className="mb-2 font-semibold">Saldos por cuidador</h2>
        {balances.length === 0 ? (
          <p className="text-sm text-stone-500">Sin paseos cobrables todavía.</p>
        ) : (
          <ul className="divide-y divide-stone-100">
            {balances.map((b) => (
              <li key={b.walker_id} className="flex items-center justify-between py-2 text-sm">
                <span>
                  {nameOf(b.walker_id)} <span className="text-stone-400">· {b.walks_count} paseos</span>
                </span>
                <span className="text-right">
                  <span className="font-semibold text-amber-700">{formatMoney(b.pending_cents)}</span>
                  <span className="block text-xs text-stone-500">pagado {formatMoney(b.paid_cents)}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-4">
        <h2 className="mb-2 font-semibold">Historial</h2>
        {history.length === 0 ? (
          <p className="text-sm text-stone-500">Aún no hay paseos.</p>
        ) : (
          <ul className="space-y-3">
            {history.map((w) => (
              <li key={w.id} className="card">
                <Link href={`/paseos/${w.id}`} className="flex gap-3">
                  <Thumb url={urls[w.start_photo_path]} label="Foto inicial" />
                  <Thumb url={w.end_photo_path ? urls[w.end_photo_path] : undefined} label="Foto final" />
                  <div className="min-w-0 flex-1 text-sm">
                    <div className="font-medium">{nameOf(w.walker_id)}</div>
                    <div className="text-stone-500">{formatDateTime(w.started_at)}</div>
                    {w.status === "completed" ? (
                      <div>
                        {formatDuration(w.duration_seconds)} · {formatDistance(w.distance_m)}
                      </div>
                    ) : (
                      <Badge tone="blue">En curso</Badge>
                    )}
                  </div>
                  {w.status === "completed" && (
                    <div className="text-right text-sm">
                      <div className="font-semibold">{formatMoney(w.amount_cents)}</div>
                      <Badge
                        tone={w.payment === "paid" ? "green" : w.payment === "pending" ? "amber" : "gray"}
                      >
                        {w.payment === "paid" ? "Pagado" : w.payment === "pending" ? "Pendiente" : "No cobrable"}
                      </Badge>
                    </div>
                  )}
                </Link>
                {isOwner && w.payment === "pending" && (
                  <PayActions walkId={w.id} clabe={clabes[w.walker_id] ?? null} />
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
