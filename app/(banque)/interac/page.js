import { BackLink } from "@/components/ui";
import { PageHead } from "@/components/bank";
import { requireUser } from "@/lib/supabase/server";
import InteracClient from "./InteracClient";

export const metadata = { title: "Virement Interac" };

export default async function Interac({ searchParams }) {
  const sp = (await searchParams) || {};
  const { supabase, user } = await requireUser();
  const [{ data: comptes }, { data: contacts }, { data: transferts }, { data: profil }, { data: demandes }] = await Promise.all([
    supabase.from("accounts").select("*").eq("ouvert", true).neq("type", "credit").order("created_at"),
    supabase.from("contacts").select("*").order("nom"),
    supabase.from("interac_transfers").select("id, expediteur_id, expediteur_nom, destinataire_courriel, destinataire_nom, destinataire_id, montant, message, question, statut, created_at, traite_at").order("created_at", { ascending: false }).limit(60),
    supabase.from("profiles").select("interac_depot_auto").eq("id", user.id).single(),
    supabase.from("interac_requests").select("*").order("created_at", { ascending: false }).limit(60),
  ]);
  const envoyes = (transferts || []).filter((t) => t.expediteur_id === user.id);
  const recus = (transferts || []).filter((t) => t.destinataire_id === user.id);
  return (
    <>
      <BackLink />
      <PageHead title="Virement Interac" sub={`Envoyez de l’argent à n’importe qui avec son courriel. ${user.email ? `Dépôt automatique : ${profil?.interac_depot_auto ? "activé" : "désactivé"} pour ${user.email}.` : ""}`} />
      <InteracClient comptes={comptes || []} contacts={contacts || []} envoyes={envoyes} recus={recus} deInit={sp.de} ongletInit={sp.onglet} demandes={demandes || []} uid={user.id} />
    </>
  );
}
