import Link from "next/link";
import { FileText } from "lucide-react";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getDogMembers, signUrls } from "@/lib/status";
import { formatDateTime, formatDistance, formatDuration, formatMoney } from "@/lib/format";
import { isPdfPath } from "@/lib/photos";
import { Badge, PageHeader } from "@/components/ui";
import RouteMapLoader from "@/components/map/RouteMapLoader";

export const metadata = { title: "Detalle del paseo" };

export default async function WalkDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase
    .from("walks")
    .select("*, dog:dogs(name)")
    .eq("id", id)
    .maybeSingle();
  if (!data) notFound();
  const walk = data;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: dogRow } = await supabase.from("dogs").select("owner_id").eq("id", walk.dog_id).maybeSingle();
  const canPay = walk.payment === "pending" && dogRow?.owner_id === user?.id;
  const members = await getDogMembers(supabase, walk.dog_id);
  const walkerName = members.find((m) => m.user_id === walk.walker_id)?.full_name ?? null;
  const { data: pts } = await supabase
    .from("walk_points")
    .select("lat, lng, recorded_at")
    .eq("walk_id", id)
    .order("recorded_at");
  const points = pts ?? [];
  const urls = await signUrls(supabase, "walk-photos", [walk.start_photo_path, walk.end_photo_path]);

  const proofUrl = walk.payment_proof_path
    ? (await signUrls(supabase, "payment-proofs", [walk.payment_proof_path]))[walk.payment_proof_path]
    : undefined;

  return (
    <>
      <PageHeader title={`Paseo de ${walk.dog?.name ?? "perro"}`} back={`/perros/${walk.dog_id}`} />
      <div className="space-y-4">
        <section className="card grid grid-cols-2 gap-3 text-sm">
          <Info label="Cuidador" value={walkerName ?? "—"} />
          <Info label="Inicio" value={formatDateTime(walk.started_at)} />
          <Info label="Duración" value={walk.duration_seconds != null ? formatDuration(walk.duration_seconds) : "En curso"} />
          <Info label="Distancia" value={formatDistance(walk.distance_m)} />
          <Info label="Minutos cobrables" value={String(walk.billable_minutes ?? 0)} />
          <div className="min-w-0">
            <div className="text-xs text-stone-500">Monto</div>
            <div className="mb-1 break-words text-lg font-bold">{formatMoney(walk.amount_cents)}</div>
            <Badge
              wrap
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

        {canPay && (
          <Link href={`/pagar/${walk.id}`} className="btn-primary w-full">
            Pagar este paseo
          </Link>
        )}

        {proofUrl && (
          <section className="card space-y-2">
            <h2 className="font-semibold">Comprobante</h2>
            {isPdfPath(walk.payment_proof_path) ? (
              <a href={proofUrl} target="_blank" rel="noreferrer" className="btn-secondary w-full">
                <FileText className="h-5 w-5 shrink-0" strokeWidth={1.75} aria-hidden />
                Ver comprobante (PDF)
              </a>
            ) : (
              <a href={proofUrl} target="_blank" rel="noreferrer" className="block">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={proofUrl} alt="Comprobante de transferencia" className="max-h-64 w-full rounded-xl object-contain bg-stone-50" />
              </a>
            )}
          </section>
        )}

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
    <div className="min-w-0">
      <div className="text-xs text-stone-500">{label}</div>
      <div className="break-words font-medium">{value}</div>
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
