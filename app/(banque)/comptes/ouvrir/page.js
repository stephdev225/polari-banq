import { requireUser } from "@/lib/supabase/server";
import { BackLink } from "@/components/ui";
import { PageHead } from "@/components/bank";
import OuvrirForm from "./OuvrirForm";

export const metadata = { title: "Ouvrir un compte" };

export default async function Ouvrir() {
  const { supabase } = await requireUser();
  const { data: comptes } = await supabase.from("accounts").select("id, nom, type, solde, numero").eq("ouvert", true).neq("type", "credit").order("created_at");
  return (
    <>
      <BackLink href="/comptes" label="Mes comptes" />
      <PageHead title="Ouvrir un compte" sub="Ouverture instantanée, sans frais mensuels." />
      <OuvrirForm comptes={comptes || []} />
    </>
  );
}
