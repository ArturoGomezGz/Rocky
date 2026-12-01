"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { friendlyError } from "@/lib/errors";

export default function PayActions({
  walkId,
  clabe,
}: {
  walkId: string;
  clabe: string | null;
}) {
  const router = useRouter();
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function copy() {
    if (!clabe) return setMsg("El cuidador aún no registra su CLABE.");
    try {
      await navigator.clipboard.writeText(clabe);
      setMsg("CLABE copiada.");
    } catch {
      setMsg(clabe);
    }
  }

  async function paid() {
    if (!confirm("¿Confirmas que ya pagaste este paseo por SPEI?")) return;
    setBusy(true);
    const { error } = await createClient().rpc("mark_walk_paid", { p_walk: walkId });
    setBusy(false);
    if (error) return setMsg(friendlyError(error));
    router.refresh();
  }

  return (
    <div className="mt-2">
      <div className="flex gap-2">
        <button className="btn-secondary btn-sm flex-1" onClick={copy}>
          Copiar CLABE
        </button>
        <button className="btn-primary btn-sm flex-1" onClick={paid} disabled={busy}>
          Marcar pagado
        </button>
      </div>
      {msg && <p className="mt-1 break-all text-xs text-stone-600">{msg}</p>}
    </div>
  );
}
