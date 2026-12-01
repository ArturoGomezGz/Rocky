import Link from "next/link";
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
      <header className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-bold">🐾 Mis perros</h1>
        <Link href="/perros/nuevo" className="btn-primary btn-sm">
          + Perro
        </Link>
      </header>

      <PushPrompt />

      {dogs.length === 0 ? (
        <div className="card text-center text-stone-600">
          <div className="text-5xl">🐕</div>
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
                    <div className="flex items-center gap-2">
                      <span className="truncate text-lg font-semibold">{dog.name}</span>
                      <Badge tone={isOwner ? "blue" : "gray"}>{isOwner ? "Dueño" : "Cuidador"}</Badge>
                    </div>
                    <p className="text-sm text-stone-600">
                      {st?.active_walk
                        ? `Paseando ahora${st.active_walk.walker_name ? ` (${st.active_walk.is_mine ? "tú" : st.active_walk.walker_name})` : ""}`
                        : lastEnded
                          ? `Último paseo ${timeAgo(lastEnded)}`
                          : "Sin paseos todavía"}
                    </p>
                    <div className="mt-1">
                      {!st ? (
                        <Badge tone="gray">Estado no disponible</Badge>
                      ) : st.can_walk ? (
                        <Badge tone="green">Se puede pasear</Badge>
                      ) : st.active_walk ? (
                        <Badge tone="blue">En paseo</Badge>
                      ) : st.cooldown_active && st.next_allowed_at ? (
                        <Badge tone="amber">Espera hasta {formatTime(st.next_allowed_at)}</Badge>
                      ) : (
                        <Badge tone="red">{st.reason}</Badge>
                      )}
                    </div>
                  </div>
                  <span className="text-2xl text-stone-400">›</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
