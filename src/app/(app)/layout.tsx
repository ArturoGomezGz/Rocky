import BottomNav from "@/components/BottomNav";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { needsProfile } from "@/lib/profile";
import { createClient } from "@/lib/supabase/server";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name")
    .eq("id", user.id)
    .maybeSingle();
  if (!profile || needsProfile(profile.full_name, user)) {
    const path = (await headers()).get("x-next-path") ?? "/";
    redirect(`/perfil?next=${encodeURIComponent(path)}`);
  }

  return (
    <div className="mx-auto min-h-dvh max-w-xl px-4 pb-24 pt-5">
      {children}
      <BottomNav />
    </div>
  );
}
