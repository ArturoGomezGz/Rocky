"use client";

import { Suspense, useEffect, useState } from "react";
import { Camera, Dog } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { friendlyError } from "@/lib/errors";
import { uploadPhoto, walkPhotoPath } from "@/lib/photos";
import { ErrorBox, PageHeader } from "@/components/ui";

type Phase = "intro" | "countdown" | "photo" | "sending";

function NewWalk() {
  const router = useRouter();
  const dogId = useSearchParams().get("perro");
  const [phase, setPhase] = useState<Phase>("intro");
  const [count, setCount] = useState(3);
  const [error, setError] = useState<string | null>(null);
  const [dogName, setDogName] = useState("");

  useEffect(() => {
    if (!dogId) return;
    createClient()
      .from("dogs")
      .select("name")
      .eq("id", dogId)
      .maybeSingle()
      .then(({ data }) => setDogName(data?.name ?? ""));
  }, [dogId]);

  useEffect(() => {
    if (phase !== "countdown") return;
    if (count <= 0) {
      const t = setTimeout(() => setPhase("photo"), 0);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setCount((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [phase, count]);

  async function onPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !dogId) return;
    setError(null);
    setPhase("sending");
    try {
      const supabase = createClient();
      const folder = crypto.randomUUID();
      const path = walkPhotoPath(dogId, folder, "start");
      await uploadPhoto(supabase, "walk-photos", path, file);
      const { data, error } = await supabase.rpc("start_walk", {
        p_dog: dogId,
        p_photo_path: path,
      });
      if (error) throw error;
      router.replace(`/paseo/${data.id}`);
    } catch (err) {
      setError(friendlyError(err));
      setPhase("photo");
    }
  }

  if (!dogId) return <p>Falta indicar el perro.</p>;

  return (
    <div className="mt-6 space-y-6 text-center">
      {phase === "intro" && (
        <>
          <Dog className="mx-auto h-14 w-14 text-brand" strokeWidth={1.25} aria-hidden />
          <h2 className="break-words text-xl font-bold">¿Listo para pasear a {dogName || "tu perro"}?</h2>
          <p className="text-sm text-stone-600">
            Haremos una cuenta regresiva, te pediremos una foto con el perro y su correa, y
            empezará el cronómetro y el GPS. Deja la pantalla encendida durante el paseo.
          </p>
          <button className="btn-primary w-full" onClick={() => setPhase("countdown")}>
            Empezar
          </button>
        </>
      )}
      {phase === "countdown" && (
        <div className="flex h-72 items-center justify-center text-9xl font-black text-brand">
          {count > 0 ? count : "¡Ya!"}
        </div>
      )}
      {(phase === "photo" || phase === "sending") && (
        <>
          <Camera className="mx-auto h-14 w-14 text-brand" strokeWidth={1.25} aria-hidden />
          <h2 className="text-xl font-bold">Toma una foto con la correa puesta</h2>
          <ErrorBox message={error} />
          <label className={`btn-primary w-full cursor-pointer ${phase === "sending" ? "opacity-50 pointer-events-none" : ""}`}>
            {phase === "sending" ? (
              "Subiendo foto e iniciando…"
            ) : (
              <>
                <Camera className="h-5 w-5 shrink-0" strokeWidth={1.75} aria-hidden />
                Abrir cámara
              </>
            )}
            <input
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={onPhoto}
              disabled={phase === "sending"}
            />
          </label>
        </>
      )}
      {phase === "intro" && <ErrorBox message={error} />}
    </div>
  );
}

export default function NuevoPaseoPage() {
  return (
    <>
      <PageHeader title="Iniciar paseo" back="/" />
      <Suspense>
        <NewWalk />
      </Suspense>
    </>
  );
}
