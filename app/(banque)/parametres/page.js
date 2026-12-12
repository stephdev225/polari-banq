import { BackLink } from "@/components/ui";
import { PageHead } from "@/components/bank";
import { requireUser } from "@/lib/supabase/server";
import ParametresClient from "./ParametresClient";

export const metadata = { title: "Paramètres" };

export default async function Parametres() {
  const { supabase, user } = await requireUser();
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).single();
  return (
    <>
      <BackLink />
      <PageHead title="Paramètres" sub="Alertes, virements Interac et affichage." />
      <ParametresClient profile={profile} />
    </>
  );
}
