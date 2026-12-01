import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { signUrls } from "@/lib/status";
import { formatDateTime, formatDistance, formatDuration, formatMoney } from "@/lib/format";
import { Badge, PageHeader } from "@/components/ui";
import RouteMapLoader from "@/components/map/RouteMapLoader";
import type { Walk, WalkPoint } from "@/lib/types";

export const metadata = { title: "Detalle del paseo" };

export default async function WalkDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase
    .from("walks")
    .select("*, walker:profiles!walker_id(full_name), dog:dogs(name)")
    .eq("id", id)
    .maybeSingle();
  if (!data) notFound();
  const walk = data as unknown as Walk & {
    walker: { full_name: string } | null;
    dog: { name: string } | null;
  };
  const { data: pts } = await supabase
    .from("walk_points")
    .select("lat, lng, recorded_at")
    .eq("walk_id", id)
    .order("recorded_at");
  const points = (pts ?? []) as Pick<WalkPoint, "lat" | "lng">[];
  const urls = await signUrls(supabase, "walk-photos", [walk.start_photo_path, walk.end_photo_path]);

  return (
    <>
      <PageHeader title={`Paseo de ${walk.dog?.name ?? "perro"}`} back={`/perros/${walk.dog_id}`} />
      <div className="space-y-4">
        <section className="card grid grid-cols-2 gap-3 text-sm">
          <Info label="Cuidador" value={walk.walker?.full_name ?? "—"} />
          <Info label="Inicio" value={formatDateTime(walk.started_at)} />
          <Info label="Duración" value={walk.duration_seconds != null ? formatDuration(walk.duration_seconds) : "En curso"} />
          <Info label="Distancia" value={formatDistance(walk.distance_m)} />
          <Info label="Minutos cobrables" value={String(walk.billable_minutes ?? 0)} />
          <div>
            <div className="text-xs text-stone-500">Monto</div>
            <div className="text-lg font-bold">{formatMoney(walk.amount_cents)}</div>
            <Badge
              tone={
                walk.status === "cancelled"
                  ? "red"
                  : walk.payment === "paid"
                    ? "green"
                    : walk.payment === "pending"
                      ? "amber"
                      : "gray"
              }
            >
              {walk.status === "cancelled"
                ? "Cancelado"
                : walk.status === "in_progress"
                  ? "En curso"
                  : walk.payment === "paid"
                    ? "Pagado"
                    : walk.payment === "pending"
                      ? "Pendiente de pago"
                      : "No cobrable"}
            </Badge>
          </div>
        </section>

        <section className="grid grid-cols-2 gap-3">
          <Photo url={urls[walk.start_photo_path]} label="Inicio" />
          <Photo url={walk.end_photo_path ? urls[walk.end_photo_path] : undefined} label="Final" />
        </section>

        <section>
          <h2 className="mb-2 font-semibold">Ruta</h2>
          {points.length > 0 ? (
            <RouteMapLoader points={points} className="h-72" />
          ) : (
            <p className="card text-sm text-stone-500">No se registraron puntos de GPS.</p>
          )}
        </section>
      </div>
    </>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-xs text-stone-500">{label}</div>
      <div className="font-medium">{value}</div>
    </div>
  );
}

function Photo({ url, label }: { url?: string; label: string }) {
  return (
    <figure>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={`Foto ${label}`} className="aspect-square w-full rounded-2xl object-cover" />
      ) : (
        <div className="flex aspect-square w-full items-center justify-center rounded-2xl bg-stone-100 text-sm text-stone-400">
          sin foto
        </div>
      )}
      <figcaption className="mt-1 text-center text-xs text-stone-500">{label}</figcaption>
    </figure>
  );
}
