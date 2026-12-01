"use client";

import { use, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Camera, Loader2, PartyPopper, PawPrint, RotateCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { friendlyError, geoErrorMessage } from "@/lib/errors";
import { uploadPhoto, walkPhotoPath } from "@/lib/photos";
import { clearPending, loadPending, savePending, type PendingPoint } from "@/lib/pending-points";
import { haversine } from "@/lib/geo";
import {
  formatDistance,
  formatDuration,
  formatMoney,
  nowMs,
} from "@/lib/format";
import { ErrorBox, PageHeader } from "@/components/ui";
import RouteMapLoader from "@/components/map/RouteMapLoader";
import type { Dog, Walk } from "@/lib/types";

type Phase = "loading" | "tracking" | "sending" | "done";
interface Pt {
  lat: number;
  lng: number;
}

const MAX_ACCURACY = 50;
const MIN_STEP_M = 4;
const FLUSH_MS = 15000;

export default function WalkPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("loading");
  const [walk, setWalk] = useState<Walk | null>(null);
  const [dog, setDog] = useState<Dog | null>(null);
  const [result, setResult] = useState<Walk | null>(null);
  const [points, setPoints] = useState<Pt[]>([]);
  const [distance, setDistance] = useState(0);
  const [now, setNow] = useState(nowMs);
  const [error, setError] = useState<string | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [failedFile, setFailedFile] = useState<File | null>(null);

  const distRef = useRef(0);
  const lastRef = useRef<Pt | null>(null);
  const bufferRef = useRef<PendingPoint[]>([]);
  const endInputRef = useRef<HTMLInputElement>(null);

  // Carga / recuperación del paseo en curso
  useEffect(() => {
    const supabase = createClient();
    (async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      const { data: w } = await supabase.from("walks").select("*").eq("id", id).maybeSingle();
      if (!w || w.status !== "in_progress" || w.walker_id !== user?.id) {
        router.replace(w ? `/paseos/${id}` : "/");
        return;
      }
      const [{ data: d }, { data: pts }] = await Promise.all([
        supabase.from("dogs").select("*").eq("id", w.dog_id).maybeSingle(),
        supabase.from("walk_points").select("lat, lng, recorded_at").eq("walk_id", id).order("recorded_at"),
      ]);
      // Recupera puntos que no alcanzaron a enviarse (guardados en localStorage) y se reenvían.
      const stored = loadPending(id);
      bufferRef.current = stored;
      const known = new Set((pts ?? []).map((p) => new Date(p.recorded_at).getTime()));
      const merged = [
        ...(pts ?? []).map((p) => ({ lat: p.lat, lng: p.lng, t: new Date(p.recorded_at).getTime() })),
        ...stored
          .filter((p) => !known.has(new Date(p.recorded_at).getTime()))
          .map((p) => ({ lat: p.lat, lng: p.lng, t: new Date(p.recorded_at).getTime() })),
      ].sort((a, b) => a.t - b.t);
      const list: Pt[] = merged.map((p) => ({ lat: p.lat, lng: p.lng }));
      let dist = 0;
      for (let i = 1; i < list.length; i++) dist += haversine(list[i - 1], list[i]);
      distRef.current = dist;
      lastRef.current = list[list.length - 1] ?? null;
      setDistance(dist);
      setPoints(list);
      setWalk(w as Walk);
      setDog(d as Dog);
      setPhase("tracking");
    })();
  }, [id, router]);

  // Cronómetro
  useEffect(() => {
    if (phase === "loading" || phase === "done") return;
    const t = setInterval(() => setNow(nowMs()), 1000);
    return () => clearInterval(t);
  }, [phase]);

  const flush = useCallback(async () => {
    const rows = bufferRef.current;
    if (rows.length === 0) return;
    bufferRef.current = [];
    const { error } = await createClient()
      .from("walk_points")
      .upsert(rows, { onConflict: "walk_id,recorded_at", ignoreDuplicates: true });
    if (error) bufferRef.current = [...rows, ...bufferRef.current];
    savePending(id, bufferRef.current);
  }, [id]);

  // Al volver la conexión, reenviar lo pendiente.
  useEffect(() => {
    const onOnline = () => void flush();
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [flush]);

  // Reintento inmediato de lo recuperado de localStorage.
  useEffect(() => {
    if (phase === "tracking") void flush();
    // solo al entrar en tracking por primera vez
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase === "tracking"]);

  // GPS
  const active = phase === "tracking" || phase === "sending";
  useEffect(() => {
    if (!active) return;
    if (!("geolocation" in navigator)) {
      const t = setTimeout(() => setGpsError("Este dispositivo no tiene GPS disponible."), 0);
      return () => clearTimeout(t);
    }
    const wid = navigator.geolocation.watchPosition(
      (pos) => {
        setGpsError(null);
        if (pos.coords.accuracy > MAX_ACCURACY) return;
        const p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        const last = lastRef.current;
        if (last) {
          const d = haversine(last, p);
          if (d < MIN_STEP_M) return;
          distRef.current += d;
          setDistance(distRef.current);
        }
        lastRef.current = p;
        setPoints((prev) => [...prev, p]);
        bufferRef.current.push({
          walk_id: id,
          recorded_at: new Date(pos.timestamp).toISOString(),
          lat: p.lat,
          lng: p.lng,
          accuracy_m: pos.coords.accuracy,
        });
        savePending(id, bufferRef.current);
      },
      (err) => setGpsError(geoErrorMessage(err.code)),
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 },
    );
    const timer = setInterval(flush, FLUSH_MS);
    const onHide = () => {
      if (document.visibilityState === "hidden") flush();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      navigator.geolocation.clearWatch(wid);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [active, id, flush]);

  // Wake Lock
  useEffect(() => {
    if (!active || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let cancelled = false;
    const acquire = async () => {
      try {
        const l = await navigator.wakeLock.request("screen");
        if (cancelled) l.release().catch(() => {});
        else lock = l;
      } catch {
        // no disponible o denegado
      }
    };
    const onVis = () => {
      if (document.visibilityState === "visible") acquire();
    };
    acquire();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVis);
      lock?.release().catch(() => {});
    };
  }, [active]);

  async function finish(file: File) {
    if (!walk) return;
    setError(null);
    setFailedFile(null);
    setPhase("sending");
    try {
      const supabase = createClient();
      // Misma carpeta que la foto inicial: {dog_id}/{walk_folder}/end.jpg
      const folder = walk.start_photo_path.split("/")[1];
      const path = walkPhotoPath(walk.dog_id, folder, "end");
      await uploadPhoto(supabase, "walk-photos", path, file);
      await flush();
      if (bufferRef.current.length > 0)
        throw new Error("Failed to fetch"); // puntos sin enviar: no cerrar el paseo sin su ruta
      const { data, error } = await supabase.rpc("end_walk", {
        p_walk: walk.id,
        p_photo_path: path,
        p_distance_m: Math.round(distRef.current),
      });
      if (error) throw error;
      clearPending(walk.id);
      setResult(data);
      setPhase("done");
    } catch (err) {
      setError(friendlyError(err));
      setFailedFile(file); // se conserva la foto para reintentar
      setPhase("tracking");
    }
  }

  function onEndPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return; // cámara cancelada
    void finish(file);
  }

  async function cancel() {
    if (!walk || !confirm("¿Cancelar este paseo? No se cobrará.")) return;
    setError(null);
    const { error } = await createClient().rpc("cancel_walk", { p_walk: walk.id });
    if (error) return setError(friendlyError(error));
    clearPending(walk.id);
    router.replace(`/perros/${walk.dog_id}`);
    router.refresh();
  }

  if (phase === "loading") return <p className="text-stone-500">Cargando paseo…</p>;

  if (phase === "done" && result && dog) {
    const mins = Math.floor((result.duration_seconds ?? 0) / 60);
    const billable = (result.billable_minutes ?? 0) > 0;
    return (
      <div className="mt-8 space-y-4 text-center">
        {billable ? (
          <PartyPopper className="mx-auto h-14 w-14 text-brand" strokeWidth={1.25} aria-hidden />
        ) : (
          <PawPrint className="mx-auto h-14 w-14 text-stone-400" strokeWidth={1.25} aria-hidden />
        )}
        {billable ? (
          <>
            <h1 className="break-words text-4xl font-black text-brand">+{formatMoney(result.amount_cents)}</h1>
            <p className="break-words text-stone-600">
              ganados por {result.billable_minutes} min cobrables
              {mins > (result.billable_minutes ?? 0) ? ` (de ${mins} min caminados)` : ""}.
            </p>
          </>
        ) : (
          <>
            <h1 className="break-words text-2xl font-bold">Paseo no cobrable</h1>
            <p className="break-words text-stone-600">
              {mins < dog.min_minutes
                ? `El paseo duró ${mins} min y el mínimo para cobrar es ${dog.min_minutes} min.`
                : "Este perro ya alcanzó su límite diario de minutos cobrables."}
            </p>
          </>
        )}
        <p className="text-sm text-stone-500">
          <span className="whitespace-nowrap">{formatDuration(result.duration_seconds)}</span>
          {" · "}
          <span className="whitespace-nowrap">{formatDistance(result.distance_m)}</span>
        </p>
        <div className="space-y-2">
          <Link href={`/paseos/${result.id}`} className="btn-primary w-full">
            Ver detalle del paseo
          </Link>
          <Link href="/ganancias" className="btn-secondary w-full">
            Mis ganancias
          </Link>
          <Link href="/" className="btn-secondary w-full">
            Inicio
          </Link>
        </div>
      </div>
    );
  }

  const elapsed = walk ? (now - new Date(walk.started_at).getTime()) / 1000 : 0;

  return (
    <>
      <PageHeader title={dog ? `Paseando a ${dog.name}` : "Paseo"} />
      <div className="space-y-4">
        <div className="card text-center">
          <div className="font-mono text-5xl font-bold tabular-nums min-[360px]:text-6xl">{formatDuration(elapsed)}</div>
          <div className="mt-1 text-lg text-stone-600">{formatDistance(distance)}</div>
          {dog && (
            <p className="hint break-words">
              Se cobra a partir de {dog.min_minutes} min · máx. {dog.max_minutes_per_walk} min por paseo
            </p>
          )}
        </div>

        {gpsError && (
          <div className="break-words rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800">{gpsError}</div>
        )}

        <RouteMapLoader points={points} follow className="h-64" />

        <ErrorBox message={error} />

        <input
          ref={endInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={onEndPhoto}
          data-testid="end-photo"
        />
        {phase === "sending" && (
          <button className="btn-danger w-full" disabled>
            <Loader2 className="h-5 w-5 shrink-0 animate-spin" strokeWidth={1.75} aria-hidden />
            Guardando paseo…
          </button>
        )}
        {phase === "tracking" && (
          <>
            {error && failedFile && (
              <button className="btn-primary w-full" onClick={() => finish(failedFile)}>
                <RotateCw className="h-5 w-5 shrink-0" strokeWidth={1.75} aria-hidden />
                Reintentar con la misma foto
              </button>
            )}
            <button className="btn-danger w-full" onClick={() => endInputRef.current?.click()}>
              <Camera className="h-5 w-5 shrink-0" strokeWidth={1.75} aria-hidden />
              Terminar paseo
            </button>
            <button className="btn-secondary w-full" onClick={cancel}>
              Cancelar paseo
            </button>
          </>
        )}
      </div>
    </>
  );
}
