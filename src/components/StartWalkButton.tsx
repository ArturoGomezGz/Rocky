"use client";

import { useRef, useState } from "react";
import { Dog as DogIcon, Loader2, RotateCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { friendlyError } from "@/lib/errors";
import { uploadPhoto, walkPhotoPath } from "@/lib/photos";
import { ErrorBox } from "@/components/ui";

/**
 * "Iniciar paseo": el click abre la cámara de inmediato (input oculto, .click() síncrono en el
 * mismo gesto). Al llegar la foto: comprime, sube, start_walk y navega al paseo.
 */
export default function StartWalkButton({ dogId }: { dogId: string }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const folderRef = useRef<string>("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [failedFile, setFailedFile] = useState<File | null>(null);

  async function run(file: File) {
    setError(null);
    setFailedFile(null);
    setBusy(true);
    try {
      const supabase = createClient();
      const path = walkPhotoPath(dogId, folderRef.current, "start");
      await uploadPhoto(supabase, "walk-photos", path, file);
      const { data, error } = await supabase.rpc("start_walk", { p_dog: dogId, p_photo_path: path });
      if (error) throw error;
      router.push(`/paseo/${data.id}`);
      // se mantiene "Iniciando…" hasta que la navegación desmonte el componente
    } catch (err) {
      setError(friendlyError(err));
      setFailedFile(file);
      setBusy(false);
    }
  }

  function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return; // cámara cancelada
    folderRef.current = crypto.randomUUID();
    void run(file);
  }

  return (
    <div className="space-y-2">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={onPick}
        data-testid="start-photo"
      />
      <button
        type="button"
        className="btn-primary w-full"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
      >
        {busy ? (
          <>
            <Loader2 className="h-5 w-5 shrink-0 animate-spin" strokeWidth={1.75} aria-hidden />
            Iniciando…
          </>
        ) : (
          <>
            <DogIcon className="h-5 w-5 shrink-0" strokeWidth={1.75} aria-hidden />
            Iniciar paseo
          </>
        )}
      </button>
      <ErrorBox message={error} />
      {error && failedFile && !busy && (
        <div className="flex gap-2">
          <button type="button" className="btn-secondary btn-sm flex-1" onClick={() => run(failedFile)}>
            <RotateCw className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden />
            Reintentar con la misma foto
          </button>
          <button type="button" className="btn-secondary btn-sm flex-1" onClick={() => inputRef.current?.click()}>
            Tomar otra foto
          </button>
        </div>
      )}
    </div>
  );
}
