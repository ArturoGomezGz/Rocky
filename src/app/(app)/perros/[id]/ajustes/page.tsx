import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { signUrls } from "@/lib/status";
import DogForm from "@/components/DogForm";
import Caretakers from "@/components/Caretakers";
import { PageHeader } from "@/components/ui";
import type { Caretaker, Dog } from "@/lib/types";

export const metadata = { title: "Ajustes del perro" };

export default async function AjustesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data } = await supabase.from("dogs").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const dog = data as Dog;
  if (dog.owner_id !== user?.id) redirect(`/perros/${id}`);

  const [{ data: ct }, { data: inv }, urls] = await Promise.all([
    supabase
      .from("dog_caretakers")
      .select("dog_id, user_id, status, created_at, profile:profiles(full_name, phone)")
      .eq("dog_id", id),
    supabase
      .from("invitations")
      .select("token, expires_at")
      .eq("dog_id", id)
      .is("used_at", null)
      .gt("expires_at", new Date().toISOString())
      .order("expires_at", { ascending: false }),
    signUrls(supabase, "dog-photos", [dog.photo_path]),
  ]);

  return (
    <>
      <PageHeader title={`Ajustes de ${dog.name}`} back={`/perros/${id}`} />
      <div className="space-y-4">
        <DogForm dog={dog} avatarUrl={dog.photo_path ? urls[dog.photo_path] : null} />
        <Caretakers
          dogId={id}
          dogName={dog.name}
          caretakers={(ct ?? []) as unknown as Caretaker[]}
          invitations={inv ?? []}
        />
      </div>
    </>
  );
}
