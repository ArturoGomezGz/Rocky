import Link from "next/link";
import { ChevronRight, Dog, PawPrint, Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { loadDogStatuses, signUrls } from "@/lib/status";
import { formatTime, timeAgo } from "@/lib/format";
import { Badge, DogAvatar } from "@/components/ui";
import { PushPrompt } from "@/components/PushSettings";

export default async function HomePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data } = await supabase
    .from("dogs")
    .select("*")
    .eq("active", true)
    .order("name");
  const dogs = data ?? [];
  const [statuses, urls] = await Promise.all([
    loadDogStatuses(supabase, dogs.map((d) => d.id)),
    signUrls(supabase, "dog-photos", dogs.map((d) => d.photo_path)),
  ]);

  return (
    <>
      <header className="mb-4 flex items-center justify-between gap-3">
        <h1 className="flex min-w-0 items-center gap-2 text-2xl font-bold">
          <PawPrint className="h-6 w-6 shrink-0 text-brand" strokeWidth={1.75} aria-hidden />
          <span className="truncate">Mis perros</span>
        </h1>
        <Link href="/perros/nuevo" className="btn-primary btn-sm shrink-0 whitespace-nowrap">
          <Plus className="h-4 w-4" strokeWidth={2} aria-hidden />
          Perro
        </Link>
      </header>

      <PushPrompt />

      {dogs.length === 0 ? (
        <div className="card text-center text-stone-600">
          <Dog className="mx-auto h-12 w-12 text-stone-400" strokeWidth={1.25} aria-hidden />
          <p className="mt-2">
            Aún no tienes perros. Registra el tuyo o abre un link de invitación que te mande un
            dueño.
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {dogs.map((dog) => {
            const st = statuses[dog.id];
            const lastEnded = st?.last_walk?.ended_at;
            const isOwner = dog.owner_id === user?.id;
            return (
              <li key={dog.id}>
                <Link href={`/perros/${dog.id}`} className="card flex items-center gap-3 hover:bg-stone-50">
                  <DogAvatar url={dog.photo_path ? urls[dog.photo_path] : null} name={dog.name} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-lg font-semibold">{dog.name}</div>
                    <p className="break-words text-sm text-stone-600">
                      {st?.active_walk
                        ? `Paseando ahora${st.active_walk.walker_name ? ` (${st.active_walk.is_mine ? "tú" : st.active_walk.walker_name})` : ""}`
                        : lastEnded
                          ? `Último paseo ${timeAgo(lastEnded)}`
                          : "Sin paseos todavía"}
                    </p>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      <Badge tone={isOwner ? "blue" : "gray"}>{isOwner ? "Dueño" : "Cuidador"}</Badge>
                      {!st ? (
                        <Badge tone="gray">Estado no disponible</Badge>
                      ) : st.can_walk ? (
                        <Badge tone="green">Se puede pasear</Badge>
                      ) : st.active_walk ? (
                        <Badge tone="blue">En paseo</Badge>
                      ) : st.cooldown_active && st.next_allowed_at ? (
                        <Badge tone="amber" wrap>Espera hasta {formatTime(st.next_allowed_at)}</Badge>
                      ) : (
                        <Badge tone="red" wrap>{st.reason}</Badge>
                      )}
                    </div>
                  </div>
                  <ChevronRight className="h-6 w-6 shrink-0 text-stone-400" strokeWidth={1.75} aria-hidden />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
