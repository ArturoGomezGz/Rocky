import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { TZ, formatMoney } from "@/lib/format";
import { PageHeader } from "@/components/ui";
import PayPanel, { type PendingItem } from "@/components/PayPanel";

export const metadata = { title: "Pagar paseo" };

function shortDate(iso: string) {
  return new Intl.DateTimeFormat("es-MX", { timeZone: TZ, day: "numeric", month: "short" }).format(
    new Date(iso),
  );
}

export default async function PagarPage({ params }: { params: Promise<{ walkId: string }> }) {
  const { walkId } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: walk } = await supabase
    .from("walks")
    .select("*, dog:dogs(name, owner_id)")
    .eq("id", walkId)
    .maybeSingle();
  if (!walk) notFound();
  // Solo el dueño paga; los demás ven el detalle del paseo.
  if (walk.dog?.owner_id !== user?.id) redirect(`/paseos/${walkId}`);

  const { data: walker } = await supabase
    .from("profiles")
    .select("full_name, clabe")
    .eq("id", walk.walker_id)
    .maybeSingle();
  const walkerName = walker?.full_name ?? "Cuidador";
  const date = shortDate(walk.ended_at ?? walk.started_at);

  if (walk.payment !== "pending") {
    const paid = walk.payment === "paid";
    return (
      <>
        <PageHeader title="Pagar paseo" back={`/paseos/${walkId}`} />
        <div className="card space-y-3 text-center">
          <p className="font-medium">
            {paid
              ? `Este paseo ya está pagado (${formatMoney(walk.amount_cents)}).`
              : "Este paseo no genera cobro."}
          </p>
          <Link href={`/paseos/${walkId}`} className="btn-secondary">
            Ver detalle del paseo
          </Link>
        </div>
      </>
    );
  }

  const { data: rest } = await supabase
    .from("walks")
    .select("id, dog_id, amount_cents, ended_at, started_at, dog:dogs(name, owner_id)")
    .eq("walker_id", walk.walker_id)
    .eq("status", "completed")
    .eq("payment", "pending")
    .neq("id", walkId)
    .order("started_at");
  const others: PendingItem[] = (rest ?? [])
    .filter((w) => w.dog?.owner_id === user?.id)
    .map((w) => ({
      id: w.id,
      dogId: w.dog_id,
      dogName: w.dog?.name ?? "Perro",
      date: shortDate(w.ended_at ?? w.started_at),
      cents: w.amount_cents ?? 0,
    }));

  const dogNames = [...new Set([walk.dog?.name ?? "Perro", ...others.map((o) => o.dogName)])];
  return (
    <>
      <PageHeader title="Pagar paseo" back={`/paseos/${walkId}`} />
      <PayPanel
        walkId={walkId}
        dogId={walk.dog_id}
        walkerName={walkerName}
        clabe={walker?.clabe ?? null}
        amountCents={walk.amount_cents ?? 0}
        concept={`Paseo ${walk.dog?.name ?? ""} ${date}`.replace(/\s+/g, " ").trim()}
        others={others}
        totalConcept={`Paseos ${dogNames.join(", ")} hasta ${date}`}
      />
    </>
  );
}
