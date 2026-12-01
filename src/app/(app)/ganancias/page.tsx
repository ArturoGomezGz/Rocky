import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime, formatMoney } from "@/lib/format";
import { Badge, PageHeader } from "@/components/ui";
import type { Balance } from "@/lib/types";

export const metadata = { title: "Mis ganancias" };

export default async function GananciasPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const uid = user?.id ?? "";
  const [{ data: bal }, { data: recent }] = await Promise.all([
    supabase.from("walker_balances").select("*, dog:dogs(name)").eq("walker_id", uid),
    supabase
      .from("walks")
      .select("id, started_at, amount_cents, payment, dog:dogs(name)")
      .eq("walker_id", uid)
      .eq("status", "completed")
      .order("started_at", { ascending: false })
      .limit(30),
  ]);
  const balances = (bal ?? []) as unknown as (Balance & { dog: { name: string } | null })[];
  const pending = balances.reduce((s, b) => s + b.pending_cents, 0);
  const paid = balances.reduce((s, b) => s + b.paid_cents, 0);
  const walks = (recent ?? []) as unknown as {
    id: string;
    started_at: string;
    amount_cents: number | null;
    payment: string | null;
    dog: { name: string } | null;
  }[];

  return (
    <>
      <PageHeader title="Mis ganancias" />
      <div className="grid grid-cols-2 gap-3">
        <div className="card">
          <div className="text-xs text-stone-500">Pendiente por cobrar</div>
          <div className="text-xl font-bold text-amber-700">{formatMoney(pending)}</div>
        </div>
        <div className="card">
          <div className="text-xs text-stone-500">Ya pagado</div>
          <div className="text-xl font-bold text-emerald-700">{formatMoney(paid)}</div>
        </div>
      </div>

      {balances.length > 0 && (
        <section className="card mt-4">
          <h2 className="mb-2 font-semibold">Por perro</h2>
          <ul className="divide-y divide-stone-100 text-sm">
            {balances.map((b) => (
              <li key={b.dog_id} className="flex items-center justify-between py-2">
                <Link href={`/perros/${b.dog_id}`}>
                  {b.dog?.name ?? "Perro"} <span className="text-stone-400">· {b.walks_count} paseos</span>
                </Link>
                <span className="text-right">
                  <span className="font-semibold text-amber-700">{formatMoney(b.pending_cents)}</span>
                  <span className="block text-xs text-stone-500">pagado {formatMoney(b.paid_cents)}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-4">
        <h2 className="mb-2 font-semibold">Paseos recientes</h2>
        {walks.length === 0 ? (
          <p className="text-sm text-stone-500">Todavía no has completado paseos.</p>
        ) : (
          <ul className="space-y-2">
            {walks.map((w) => (
              <li key={w.id}>
                <Link href={`/paseos/${w.id}`} className="card flex items-center justify-between text-sm">
                  <span>
                    <span className="font-medium">{w.dog?.name ?? "Perro"}</span>
                    <span className="block text-xs text-stone-500">{formatDateTime(w.started_at)}</span>
                  </span>
                  <span className="text-right">
                    <span className="font-semibold">{formatMoney(w.amount_cents)}</span>
                    <span className="block">
                      <Badge tone={w.payment === "paid" ? "green" : w.payment === "pending" ? "amber" : "gray"}>
                        {w.payment === "paid" ? "Pagado" : w.payment === "pending" ? "Pendiente" : "No cobrable"}
                      </Badge>
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
