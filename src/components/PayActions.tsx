"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { friendlyError } from "@/lib/errors";
import { payWalks } from "@/lib/photos";
import ProofPicker from "@/components/ProofPicker";

export default function PayActions({
  walkId,
  dogId,
  clabe,
}: {
  walkId: string;
  dogId: string;
  clabe: string | null;
}) {
  const router = useRouter();
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [proof, setProof] = useState<File | null>(null);
  const [folder] = useState(() => crypto.randomUUID());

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
    setMsg(null);
    try {
      await payWalks(createClient(), [{ id: walkId, dogId }], proof, folder);
    } catch (err) {
      setBusy(false);
      return setMsg(friendlyError(err));
    }
    setBusy(false);
    router.refresh();
  }

  return (
    <div className="mt-2">
      <div className="mb-2">
        <ProofPicker file={proof} onChange={setProof} disabled={busy} />
      </div>
      <div className="flex flex-wrap gap-2">
        <button className="btn-secondary btn-sm flex-1 whitespace-nowrap" onClick={copy}>
          <Copy className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden />
          Copiar CLABE
        </button>
        <button className="btn-primary btn-sm flex-1 whitespace-nowrap" onClick={paid} disabled={busy}>
          <Check className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden />
          Marcar pagado
        </button>
      </div>
      {msg && <p className="mt-1 break-all text-xs text-stone-600">{msg}</p>}
    </div>
  );
}
