"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { needsProfile } from "@/lib/profile";
import { friendlyError } from "@/lib/errors";
import { ErrorBox, PageHeader } from "@/components/ui";
import BottomNav from "@/components/BottomNav";
import { PushSettings } from "@/components/PushSettings";

function ProfileForm() {
  const router = useRouter();
  const params = useSearchParams();
  const rawNext = params.get("next") ?? "/";
  const next = rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/";

  const [loading, setLoading] = useState(true);
  const [isNew, setIsNew] = useState(false);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [clabe, setClabe] = useState("");
  const [adult, setAdult] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    (async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;
      const { data } = await supabase
        .from("profiles")
        .select("full_name, phone, clabe")
        .eq("id", user.id)
        .maybeSingle();
      if (data) {
        const incomplete = needsProfile(data.full_name, user);
        // Si el nombre sigue siendo el correo por defecto, lo dejamos vacío para que lo escriban.
        setFullName(incomplete ? "" : data.full_name);
        setPhone(data.phone ?? "");
        setClabe(data.clabe ?? "");
        setAdult(!incomplete);
        setIsNew(incomplete);
      } else setIsNew(true);
      setLoading(false);
    })();
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setOk(false);
    const cl = clabe.replace(/\s/g, "");
    if (cl && !/^\d{18}$/.test(cl)) {
      setError("La CLABE debe tener exactamente 18 dígitos.");
      return;
    }
    if (!adult) {
      setError("Debes confirmar que eres mayor de edad.");
      return;
    }
    setSaving(true);
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      router.push("/login");
      return;
    }
    // El perfil ya existe (lo crea un trigger al registrarse): solo se actualiza.
    const { data: updated, error } = await supabase
      .from("profiles")
      .update({
        full_name: fullName.trim(),
        phone: phone.trim() || null,
        clabe: cl || null,
      })
      .eq("id", user.id)
      .select("id");
    if (!error && (!updated || updated.length === 0)) {
      setSaving(false);
      return setError("No encontramos tu perfil. Cierra sesión y vuelve a entrar.");
    }
    setSaving(false);
    if (error) return setError(friendlyError(error));
    setOk(true);
    if (isNew) {
      router.replace(next);
      router.refresh();
    }
  }

  async function signOut() {
    await createClient().auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  if (loading) return <p className="text-stone-500">Cargando…</p>;

  return (
    <>
      {isNew && (
        <div className="card mb-4 bg-teal-50 text-sm">
          ¡Bienvenido! Completa tu perfil para empezar.
        </div>
      )}
      <form onSubmit={onSubmit} className="card space-y-4">
        <div>
          <label className="label" htmlFor="name">Nombre completo</label>
          <input id="name" required className="input" value={fullName} onChange={(e) => setFullName(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="phone">Teléfono (opcional)</label>
          <input id="phone" type="tel" inputMode="tel" className="input" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="clabe">CLABE interbancaria (para recibir pagos)</label>
          <input
            id="clabe"
            inputMode="numeric"
            maxLength={22}
            className="input font-mono"
            placeholder="18 dígitos"
            value={clabe}
            onChange={(e) => setClabe(e.target.value.replace(/[^\d\s]/g, ""))}
          />
          <p className="hint">
            Solo guardamos tu CLABE. El dueño te paga directo por SPEI; la app no mueve dinero.
          </p>
        </div>
        <label className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm">
          <input type="checkbox" className="mt-1 h-4 w-4" checked={adult} onChange={(e) => setAdult(e.target.checked)} />
          <span>
            Confirmo que soy <b>mayor de edad</b>. Si un menor va a pasear, la cuenta debe ser de su
            padre, madre o tutor, quien autoriza y recibe el pago.
          </span>
        </label>
        <ErrorBox message={error} />
        {ok && <p className="text-sm text-emerald-700">Perfil guardado.</p>}
        <button className="btn-primary w-full" disabled={saving}>
          {saving ? "Guardando…" : "Guardar"}
        </button>
      </form>
      <button onClick={signOut} className="btn-secondary mt-4 w-full">Cerrar sesión</button>
    </>
  );
}

export default function PerfilPage() {
  return (
    <div className="mx-auto min-h-dvh max-w-xl px-4 pb-24 pt-5">
      <PageHeader title="Mi perfil" />
      <Suspense>
        <ProfileForm />
      </Suspense>
      <PushSettings />
      <BottomNav />
    </div>
  );
}
