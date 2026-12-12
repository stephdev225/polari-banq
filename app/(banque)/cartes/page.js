import { BackLink } from "@/components/ui";
import { PageHead } from "@/components/bank";
import { requireUser } from "@/lib/supabase/server";
import { nomComplet } from "@/lib/format";
import CartesClient from "./CartesClient";

export const metadata = { title: "Mes cartes" };

export default async function Cartes() {
  const { supabase, user } = await requireUser();
  const [{ data: cartes }, { data: profile }] = await Promise.all([
    supabase.from("cards").select("id, type, nom, last4, expiration, gelee, sans_contact, achats_en_ligne, retraits_etranger, limite_quotidienne, statut, account_id, accounts(nom, solde, limite_credit, type)").order("type"),
    supabase.from("profiles").select("prenom, nom").eq("id", user.id).single(),
  ]);
  return (
    <>
      <BackLink />
      <PageHead title="Mes cartes" sub="Gelez une carte en un instant, gérez vos limites et vos paiements." />
      <CartesClient cartes={cartes || []} titulaire={nomComplet(profile).toUpperCase()} />
    </>
  );
}
