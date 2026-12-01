"use client";

import { useEffect, useState } from "react";
import { Bell, BellOff, BellRing } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { usePush } from "@/lib/push";
import { friendlyError } from "@/lib/errors";
import { ErrorBox } from "@/components/ui";

/** Tarjeta de /perfil para activar o desactivar las notificaciones push. */
export function PushSettings() {
  const { state, busy, error, enable, disable } = usePush();
  const [ready, setReady] = useState<boolean | null>(null);
  const [prefError, setPrefError] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!user) return;
      const { data } = await supabase.from("profiles").select("notify_ready").eq("id", user.id).maybeSingle();
      setReady(data?.notify_ready ?? true);
    });
  }, []);

  async function toggleReady(v: boolean) {
    setPrefError(null);
    setReady(v);
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    const { error } = await supabase.from("profiles").update({ notify_ready: v }).eq("id", user.id);
    if (error) {
      setReady(!v);
      setPrefError(friendlyError(error));
    }
  }

  return (
    <section className="card mt-4 space-y-3">
      <h2 className="flex items-center gap-2 font-semibold">
        <Bell size={18} aria-hidden /> Notificaciones
      </h2>

      {state === "loading" && <p className="text-sm text-stone-500">Revisando…</p>}

      {state === "unsupported" && (
        <p className="text-sm text-stone-600">
          Este navegador no admite notificaciones. Prueba con Chrome, Edge, Firefox o Safari
          actualizado.
        </p>
      )}

      {state === "ios-install" && (
        <p className="text-sm text-stone-600">
          En iPhone y iPad las notificaciones solo funcionan con la app instalada. Abre esta página
          en Safari, toca Compartir y elige <b>Agregar a pantalla de inicio</b> (requiere iOS 16.4
          o superior). Después abre Rocky Walks desde el ícono y activa los avisos aquí.
        </p>
      )}

      {state === "denied" && (
        <p className="text-sm text-stone-600">
          Bloqueaste las notificaciones para este sitio. Habilítalas desde los ajustes del
          navegador o del sistema y vuelve a esta pantalla.
        </p>
      )}

      {(state === "off" || state === "on") && (
        <>
          <p className="text-sm text-stone-600">
            {state === "on"
              ? "Las notificaciones están activas en este dispositivo."
              : "Recibe avisos cuando un perro salga a pasear, termine su paseo o esté listo para salir."}
          </p>
          {state === "off" ? (
            <button type="button" className="btn-primary w-full" onClick={enable} disabled={busy}>
              <BellRing size={18} aria-hidden /> {busy ? "Activando…" : "Activar notificaciones"}
            </button>
          ) : (
            <button type="button" className="btn-secondary w-full" onClick={disable} disabled={busy}>
              <BellOff size={18} aria-hidden /> {busy ? "Desactivando…" : "Desactivar en este dispositivo"}
            </button>
          )}
          <ErrorBox message={error} />
        </>
      )}

      {ready !== null && (
        <label className="flex items-start gap-2 rounded-xl bg-stone-50 p-3 text-sm">
          <input
            type="checkbox"
            className="mt-1 h-4 w-4"
            checked={ready}
            onChange={(e) => toggleReady(e.target.checked)}
          />
          <span>
            Avisarme cuando un perro ya pueda salir a pasear (y recordatorios). Entre 10 p. m. y 7
            a. m. no se envían.
          </span>
        </label>
      )}
      <ErrorBox message={prefError} />
    </section>
  );
}

/** Aviso discreto en inicio si las notificaciones no están activas. */
export function PushPrompt() {
  const { state, busy, enable } = usePush();
  const [hidden, setHidden] = useState(() => {
    try {
      return localStorage.getItem("push-prompt-dismissed") === "1";
    } catch {
      return false;
    }
  });
  if (hidden || state !== "off") return null;

  function dismiss() {
    setHidden(true);
    try {
      localStorage.setItem("push-prompt-dismissed", "1");
    } catch {}
  }

  return (
    <div className="mb-4 flex items-center gap-3 rounded-2xl border border-teal-200 bg-teal-50 p-3 text-sm">
      <Bell size={20} className="shrink-0 text-teal-700" aria-hidden />
      <span className="min-w-0 flex-1">Activa las notificaciones para enterarte de los paseos.</span>
      <button type="button" className="btn-primary btn-sm" onClick={enable} disabled={busy}>
        Activar
      </button>
      <button type="button" className="text-stone-500 underline" onClick={dismiss}>
        Ahora no
      </button>
    </div>
  );
}
