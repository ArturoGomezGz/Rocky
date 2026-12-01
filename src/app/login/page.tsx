"use client";

import { Suspense, useState } from "react";
import { Mail, PawPrint } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { friendlyError } from "@/lib/errors";
import { ErrorBox } from "@/components/ui";

function LoginForm() {
  const params = useSearchParams();
  const next = params.get("next") ?? "/";
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(
    params.get("error") ? "El enlace no es válido o ya expiró. Pide uno nuevo." : null,
  );

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
      },
    });
    setLoading(false);
    if (error) setError(friendlyError(error));
    else setSent(true);
  }

  if (sent)
    return (
      <div className="card text-center">
        <Mail className="mx-auto h-10 w-10 text-brand" strokeWidth={1.25} aria-hidden />
        <h2 className="mt-2 text-lg font-semibold">Revisa tu correo</h2>
        <p className="mt-1 text-sm text-stone-600">
          Te enviamos un enlace a <b className="break-all">{email}</b>. Ábrelo en este mismo dispositivo para entrar.
        </p>
        <button className="btn-secondary btn-sm mt-4" onClick={() => setSent(false)}>
          Usar otro correo
        </button>
      </div>
    );

  return (
    <form onSubmit={onSubmit} className="card space-y-4">
      <div>
        <label htmlFor="email" className="label">
          Correo electrónico
        </label>
        <input
          id="email"
          type="email"
          required
          autoComplete="email"
          className="input"
          placeholder="tu@correo.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <p className="hint">Sin contraseñas: te mandamos un enlace para entrar.</p>
      </div>
      <ErrorBox message={error} />
      <button className="btn-primary w-full" disabled={loading}>
        {loading ? "Enviando…" : "Enviarme el enlace"}
      </button>
    </form>
  );
}

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4 py-10">
      <div className="mb-6 text-center">
        <PawPrint className="mx-auto h-14 w-14 text-brand" strokeWidth={1.25} aria-hidden />
        <h1 className="mt-2 text-3xl font-bold text-brand">Rocky Walks</h1>
        <p className="mt-1 text-stone-600">Pasea al perro de un vecino y gana un poco.</p>
      </div>
      <Suspense>
        <LoginForm />
      </Suspense>
    </main>
  );
}
