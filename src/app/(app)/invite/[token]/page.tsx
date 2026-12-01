"use client";

import { use, useState } from "react";
import { Dog } from "lucide-react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { friendlyError } from "@/lib/errors";
import { ErrorBox } from "@/components/ui";

export default function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function accept() {
    setBusy(true);
    setError(null);
    const { data, error } = await createClient().rpc("accept_invitation", { p_token: token });
    if (error) {
      setBusy(false);
      return setError(friendlyError(error));
    }
    router.replace(`/perros/${data}`);
    router.refresh();
  }

  return (
    <div className="card mt-10 space-y-4 text-center">
      <Dog className="mx-auto h-14 w-14 text-brand" strokeWidth={1.25} aria-hidden />
      <h1 className="text-xl font-bold">Te invitaron a pasear un perro</h1>
      <p className="text-sm text-stone-600">
        Al aceptar podrás iniciar paseos, registrarlos con fotos y ganar el pago que defina el dueño.
      </p>
      <ErrorBox message={error} />
      <button className="btn-primary w-full" onClick={accept} disabled={busy}>
        {busy ? "Aceptando…" : "Aceptar invitación"}
      </button>
    </div>
  );
}
