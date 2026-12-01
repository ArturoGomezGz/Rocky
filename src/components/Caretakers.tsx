"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Copy, Link2, Share2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { friendlyError } from "@/lib/errors";
import { formatDateTime } from "@/lib/format";
import { Badge, ErrorBox } from "@/components/ui";
import type { CaretakerStatus } from "@/lib/types";

export interface CaretakerRow {
  user_id: string;
  full_name: string;
  status: CaretakerStatus;
  phone: string | null;
}

export interface InvitationRow {
  token: string;
  expires_at: string;
}

export default function Caretakers({
  dogId,
  dogName,
  caretakers,
  invitations,
}: {
  dogId: string;
  dogName: string;
  caretakers: CaretakerRow[];
  invitations: InvitationRow[];
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const link = (token: string) => `${window.location.origin}/invite/${token}`;

  async function remove(userId: string, name: string) {
    if (!confirm(`¿Quitar a ${name} como cuidador?`)) return;
    setError(null);
    const { error } = await createClient()
      .from("dog_caretakers")
      .update({ status: "removed" })
      .eq("dog_id", dogId)
      .eq("user_id", userId);
    if (error) return setError(friendlyError(error));
    router.refresh();
  }

  async function generate() {
    setBusy(true);
    setError(null);
    setMsg(null);
    const { data, error } = await createClient().rpc("create_invitation", { p_dog: dogId });
    setBusy(false);
    if (error || !data) return setError(friendlyError(error));
    await share(data, true);
    router.refresh();
  }

  async function copy(token: string) {
    try {
      await navigator.clipboard.writeText(link(token));
      setMsg("Link copiado al portapapeles.");
    } catch {
      setMsg(link(token));
    }
  }

  async function share(token: string, afterCreate = false) {
    const url = link(token);
    const text = `Te invito a pasear a ${dogName} en Rocky Walks`;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: "Rocky Walks", text, url });
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
      }
    }
    await copy(token);
    if (afterCreate) setMsg("Link generado y copiado. Compártelo por WhatsApp o donde quieras.");
  }

  const visible = caretakers.filter((c) => c.status !== "removed");

  return (
    <section className="card space-y-3">
      <h2 className="font-semibold">Cuidadores</h2>
      {visible.length === 0 && <p className="text-sm text-stone-500">Aún no hay cuidadores.</p>}
      <ul className="divide-y divide-stone-100">
        {visible.map((c) => (
          <li key={c.user_id} className="space-y-2 py-2">
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <div className="break-words font-medium">{c.full_name}</div>
                {c.phone && <div className="break-words text-xs text-stone-500">{c.phone}</div>}
              </div>
              <span className="shrink-0"><Badge tone={c.status === "active" ? "green" : "amber"}>
                {c.status === "active" ? "Activo" : "Invitado"}
              </Badge></span>
            </div>
            <button
              className="btn-secondary btn-sm whitespace-nowrap"
              onClick={() => remove(c.user_id, c.full_name)}
            >
              Quitar
            </button>
          </li>
        ))}
      </ul>

      <button className="btn-primary w-full text-center" onClick={generate} disabled={busy}>
        <Link2 className="h-5 w-5 shrink-0" strokeWidth={1.75} aria-hidden />
        {busy ? "Generando…" : "Generar link de invitación"}
      </button>
      <p className="hint">El link vence en 7 días y sirve una sola vez.</p>
      <ErrorBox message={error} />
      {msg && <p className="break-all text-sm text-emerald-700">{msg}</p>}

      {invitations.length > 0 && (
        <div>
          <h3 className="mb-1 text-sm font-medium text-stone-700">Invitaciones pendientes</h3>
          <ul className="space-y-2">
            {invitations.map((i) => (
              <li key={i.token} className="flex flex-wrap items-center gap-2 text-sm">
                <span className="min-w-0 flex-1 basis-full text-stone-600 sm:basis-0">Vence {formatDateTime(i.expires_at)}</span>
                <button className="btn-secondary btn-sm whitespace-nowrap" onClick={() => copy(i.token)}>
                  <Copy className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden />
                  Copiar
                </button>
                <button className="btn-secondary btn-sm whitespace-nowrap" onClick={() => share(i.token)}>
                  <Share2 className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden />
                  Compartir
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
