import { BackLink } from "@/components/ui";
import { PageHead } from "@/components/bank";
import { requireUser } from "@/lib/supabase/server";
import ProfilForm from "./ProfilForm";

export const metadata = { title: "Mon profil" };

export default async function Profil() {
  const { supabase, user } = await requireUser();
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).single();
  return (
    <>
      <BackLink />
      <PageHead title="Mon profil" sub="Vos coordonnées sont utilisées sur vos relevés et pour vous joindre." />
      <ProfilForm profile={profile} courriel={user.email} courrielEnAttente={user.new_email} membreDepuis={user.created_at} />
    </>
  );
}
