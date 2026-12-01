import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { loadDogStatuses, signUrls } from "@/lib/status";
import { formatTime, timeAgo } from "@/lib/format";
import { Badge, DogAvatar } from "@/components/ui";
import type { Dog } from "@/lib/types";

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
  const dogs = (data ?? []) as Dog[];
  const [statuses, urls] = await Promise.all([
    loadDogStatuses(supabase, dogs),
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
                      {st.inProgress
                        ? "Paseando ahora"
                        : st.lastWalk?.ended_at
                          ? `Último paseo ${timeAgo(st.lastWalk.ended_at)}`
                          : "Sin paseos todavía"}
                    </p>
                    <div className="mt-1">
                      {st.canWalk ? (
                        <Badge tone="green">Se puede pasear</Badge>
                      ) : st.inProgress ? (
                        <Badge tone="blue">En paseo</Badge>
                      ) : st.nextAllowedAt && st.reason?.startsWith("En espera") ? (
                        <Badge tone="amber">Cooldown hasta {formatTime(st.nextAllowedAt)}</Badge>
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
