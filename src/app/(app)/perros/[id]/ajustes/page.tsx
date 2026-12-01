import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getDogMembers, signUrls } from "@/lib/status";
import DogForm from "@/components/DogForm";
import Caretakers from "@/components/Caretakers";
import { PageHeader } from "@/components/ui";

export const metadata = { title: "Ajustes del perro" };

export default async function AjustesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data } = await supabase.from("dogs").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const dog = data;
  if (dog.owner_id !== user?.id) redirect(`/perros/${id}`);

  const [members, { data: inv }, urls] = await Promise.all([
    getDogMembers(supabase, id),
    supabase
      .from("invitations")
      .select("token, expires_at")
      .eq("dog_id", id)
      .is("used_at", null)
      .gt("expires_at", new Date().toISOString())
      .order("expires_at", { ascending: false }),
    signUrls(supabase, "dog-photos", [dog.photo_path]),
  ]);

  // Teléfono: el dueño puede leer los perfiles de sus cuidadores (nunca los 'invited').
  const caretakerIds = members.filter((m) => m.role === "caretaker").map((m) => m.user_id);
  const phones: Record<string, string | null> = {};
  if (caretakerIds.length > 0) {
    const { data: profs } = await supabase.from("profiles").select("id, phone").in("id", caretakerIds);
    profs?.forEach((p) => {
      phones[p.id] = p.phone;
    });
  }
  const caretakers = members
    .filter((m) => m.role === "caretaker")
    .map((m) => ({ user_id: m.user_id, full_name: m.full_name, status: m.status, phone: phones[m.user_id] ?? null }));

  return (
    <>
      <PageHeader title={`Ajustes de ${dog.name}`} back={`/perros/${id}`} />
      <div className="space-y-4">
        <DogForm dog={dog} avatarUrl={dog.photo_path ? urls[dog.photo_path] : null} />
        <Caretakers
          dogId={id}
          dogName={dog.name}
          caretakers={caretakers}
          invitations={inv ?? []}
        />
      </div>
    </>
  );
}
