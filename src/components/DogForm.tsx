"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { friendlyError } from "@/lib/errors";
import { centsFromPesos, pesosFromCents } from "@/lib/format";
import { compressImage } from "@/lib/image";
import { DogAvatar, ErrorBox } from "@/components/ui";
import type { Dog } from "@/lib/types";

export default function DogForm({ dog, avatarUrl }: { dog?: Dog; avatarUrl?: string | null }) {
  const router = useRouter();
  const [name, setName] = useState(dog?.name ?? "");
  const [notes, setNotes] = useState(dog?.notes ?? "");
  const [rate, setRate] = useState(pesosFromCents(dog?.rate_cents_per_minute ?? 200));
  const [minMin, setMinMin] = useState(String(dog?.min_minutes ?? 10));
  const [maxWalk, setMaxWalk] = useState(String(dog?.max_minutes_per_walk ?? 30));
  const [maxDay, setMaxDay] = useState(String(dog?.max_minutes_per_day ?? 60));
  const [cooldown, setCooldown] = useState(String(dog?.cooldown_minutes ?? 180));
  const [reminder, setReminder] = useState(
    dog ? (dog.ready_reminder_minutes == null ? "" : String(dog.ready_reminder_minutes)) : "60",
  );
  const [budget, setBudget] = useState(pesosFromCents(dog?.monthly_budget_cents));
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(avatarUrl ?? null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaved(false);
    const rateCents = centsFromPesos(rate);
    if (!Number.isFinite(rateCents) || rateCents < 0) return setError("La tarifa no es válida.");
    const payload = {
      name: name.trim(),
      notes: notes.trim() || null,
      rate_cents_per_minute: rateCents,
      min_minutes: parseInt(minMin, 10),
      max_minutes_per_walk: parseInt(maxWalk, 10),
      max_minutes_per_day: parseInt(maxDay, 10),
      cooldown_minutes: parseInt(cooldown, 10),
      ready_reminder_minutes: reminder.trim() ? parseInt(reminder, 10) : null,
      monthly_budget_cents: budget.trim() ? centsFromPesos(budget) : null,
    };
    if (
      [payload.min_minutes, payload.max_minutes_per_walk, payload.max_minutes_per_day, payload.cooldown_minutes].some(
        (n) => !Number.isFinite(n) || n < 0,
      ) ||
      payload.max_minutes_per_walk <= 0 ||
      payload.max_minutes_per_day <= 0
    )
      return setError("Revisa los minutos: deben ser números válidos.");

    if (payload.ready_reminder_minutes !== null && !(payload.ready_reminder_minutes > 0))
      return setError("El recordatorio debe ser mayor a 0 minutos (o déjalo vacío).");

    setSaving(true);
    try {
      const supabase = createClient();
      let id = dog?.id;
      if (id) {
        const { error } = await supabase.from("dogs").update(payload).eq("id", id);
        if (error) throw error;
      } else {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) throw new Error("Sin sesión");
        const { data, error } = await supabase
          .from("dogs")
          .insert({ ...payload, owner_id: user.id })
          .select("id")
          .single();
        if (error) throw error;
        id = data.id as string;
      }
      if (photo && id) {
        const blob = await compressImage(photo, 800);
        const path = `${id}/avatar.jpg`;
        const { error: upErr } = await supabase.storage
          .from("dog-photos")
          .upload(path, blob, { contentType: "image/jpeg", upsert: true });
        if (upErr) throw upErr;
        const { error } = await supabase.from("dogs").update({ photo_path: path }).eq("id", id);
        if (error) throw error;
      }
      if (dog) {
        setSaved(true);
        router.refresh();
      } else {
        router.replace(`/perros/${id}/ajustes`);
        router.refresh();
      }
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="card flex flex-wrap items-center gap-4">
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="Foto" className="h-20 w-20 shrink-0 rounded-full object-cover" />
        ) : (
          <DogAvatar name={name || "Perro"} size={80} />
        )}
        <label className="btn-secondary btn-sm cursor-pointer whitespace-nowrap">
          {preview ? "Cambiar foto" : "Subir foto"}
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) {
                setPhoto(f);
                setPreview(URL.createObjectURL(f));
              }
            }}
          />
        </label>
      </div>

      <div className="card space-y-4">
        <div>
          <label className="label" htmlFor="dname">Nombre</label>
          <input id="dname" required className="input" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="notes">Notas para cuidadores</label>
          <textarea
            id="notes"
            rows={3}
            className="input"
            placeholder="Ej. jala la correa, no le des premios, llave en…"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>
      </div>

      <div className="card space-y-4">
        <h2 className="font-semibold">Reglas de pago</h2>
        <div>
          <label className="label" htmlFor="rate">Tarifa por minuto (MXN)</label>
          <input id="rate" required inputMode="decimal" className="input" value={rate} onChange={(e) => setRate(e.target.value)} />
          <p className="hint">Ej. 2 = $2.00 por minuto. Se guarda en centavos.</p>
        </div>
        <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2">
          <Num id="min" label="Mínimo para cobrar (min)" value={minMin} set={setMinMin} />
          <Num id="maxw" label="Máx. por paseo (min)" value={maxWalk} set={setMaxWalk} />
          <Num id="maxd" label="Máx. por día (min)" value={maxDay} set={setMaxDay} />
          <Num id="cd" label="Espera entre paseos (min)" value={cooldown} set={setCooldown} />
        </div>
        <div>
          <label className="label" htmlFor="reminder">Recordatorio si sigue sin pasear (min)</label>
          <input id="reminder" type="number" min={1} inputMode="numeric" className="input" value={reminder} onChange={(e) => setReminder(e.target.value)} />
          <p className="hint">
            Minutos después de avisar que el perro ya puede salir. Déjalo vacío para no enviar recordatorio.
          </p>
        </div>
        <div>
          <label className="label" htmlFor="budget">Bolsa mensual (MXN, opcional)</label>
          <input id="budget" inputMode="decimal" className="input" value={budget} onChange={(e) => setBudget(e.target.value)} />
          <p className="hint">Solo informativa: te muestra cuánto llevas gastado en el mes.</p>
        </div>
      </div>

      <ErrorBox message={error} />
      {saved && <p className="text-sm text-emerald-700">Cambios guardados.</p>}
      <button className="btn-primary w-full" disabled={saving}>
        {saving ? "Guardando…" : dog ? "Guardar cambios" : "Crear perro"}
      </button>
    </form>
  );
}

function Num({ id, label, value, set }: { id: string; label: string; value: string; set: (v: string) => void }) {
  return (
    <div className="min-w-0">
      <label className="label" htmlFor={id}>{label}</label>
      <input id={id} required type="number" min={0} inputMode="numeric" className="input" value={value} onChange={(e) => set(e.target.value)} />
    </div>
  );
}
