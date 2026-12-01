"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Copy } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { friendlyError } from "@/lib/errors";
import { payWalks } from "@/lib/photos";
import ProofPicker from "@/components/ProofPicker";
import { formatMoney } from "@/lib/format";
import { ErrorBox } from "@/components/ui";

export interface PendingItem {
  id: string;
  dogId: string;
  dogName: string;
  date: string;
  cents: number;
}

function groupClabe(c: string) {
  return c.replace(/(\d{3})(\d{3})(\d{11})(\d)/, "$1 $2 $3 $4");
}

function CopyButton({ value, label }: { value: string; label: string }) {
  const [done, setDone] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setDone(true);
      setTimeout(() => setDone(false), 2000);
    } catch {
      window.prompt("Copia el texto:", value);
    }
  }
  return (
    <button type="button" className="btn-secondary btn-sm shrink-0" onClick={copy}>
      {done ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}
      {done ? "Copiado" : label}
    </button>
  );
}

export default function PayPanel({
  walkId,
  dogId,
  walkerName,
  clabe,
  amountCents,
  concept,
  others,
  totalConcept,
}: {
  walkId: string;
  dogId: string;
  walkerName: string;
  clabe: string | null;
  amountCents: number;
  concept: string;
  others: PendingItem[];
  totalConcept: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [proof, setProof] = useState<File | null>(null);
  const [folder] = useState(() => crypto.randomUUID());
  const totalCents = amountCents + others.reduce((s, o) => s + o.cents, 0);
  const pesos = (c: number) => (c / 100).toFixed(2);

  async function markPaid(items: { id: string; dogId: string }[], message: string) {
    if (!confirm(message)) return;
    setBusy(true);
    setError(null);
    try {
      await payWalks(createClient(), items, proof, folder);
    } catch (err) {
      setBusy(false);
      setError(friendlyError(err));
      router.refresh();
      return;
    }
    setBusy(false);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <section className="card space-y-4">
        <div>
          <div className="text-xs text-stone-500">Transferir por SPEI a</div>
          <div className="text-lg font-semibold">{walkerName}</div>
        </div>

        <div>
          <div className="text-xs text-stone-500">CLABE</div>
          {clabe ? (
            <>
              <div className="my-1 break-all font-mono text-2xl font-bold tracking-wide">
                {groupClabe(clabe)}
              </div>
              <CopyButton value={clabe} label="Copiar CLABE" />
            </>
          ) : (
            <p className="rounded-xl bg-amber-50 p-3 text-sm">
              {walkerName} aún no registra su CLABE. Pídele que la agregue en su perfil.
            </p>
          )}
        </div>

        <div>
          <div className="text-xs text-stone-500">Monto de este paseo</div>
          <div className="my-1 text-3xl font-bold">{formatMoney(amountCents)}</div>
          <CopyButton value={pesos(amountCents)} label="Copiar monto" />
        </div>

        <div>
          <div className="text-xs text-stone-500">Concepto sugerido</div>
          <div className="my-1 font-medium">{concept}</div>
          <CopyButton value={concept} label="Copiar concepto" />
        </div>

        <ProofPicker file={proof} onChange={setProof} disabled={busy} />
        <p className="hint">Se adjunta al marcar pagado y lo verá el cuidador.</p>

        <button
          type="button"
          className="btn-primary w-full"
          disabled={busy}
          onClick={() => markPaid([{ id: walkId, dogId }], "¿Confirmas que ya pagaste este paseo por SPEI?")}
        >
          <Check size={18} aria-hidden /> Marcar pagado
        </button>
      </section>

      {others.length > 0 && (
        <section className="card space-y-3">
          <h2 className="font-semibold">Otros paseos pendientes de {walkerName}</h2>
          <ul className="divide-y divide-stone-100 text-sm">
            {others.map((o) => (
              <li key={o.id}>
                <Link href={`/paseos/${o.id}`} className="flex items-center justify-between py-2">
                  <span>
                    {o.dogName} · {o.date}
                  </span>
                  <span className="font-medium">{formatMoney(o.cents)}</span>
                </Link>
              </li>
            ))}
          </ul>
          <div className="flex items-center justify-between border-t border-stone-200 pt-3">
            <span className="font-semibold">Total con este paseo</span>
            <span className="text-xl font-bold">{formatMoney(totalCents)}</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <CopyButton value={pesos(totalCents)} label="Copiar total" />
            <CopyButton value={totalConcept} label="Copiar concepto" />
          </div>
          <button
            type="button"
            className="btn-primary w-full"
            disabled={busy}
            onClick={() =>
              markPaid(
                [{ id: walkId, dogId }, ...others.map((o) => ({ id: o.id, dogId: o.dogId }))],
                `¿Confirmas que ya pagaste ${formatMoney(totalCents)} por ${others.length + 1} paseos?`,
              )
            }
          >
            <Check size={18} aria-hidden /> Marcar todo pagado
          </button>
        </section>
      )}
      <ErrorBox message={error} />
    </div>
  );
}
