import { BackLink } from "@/components/ui";
import { PageHead } from "@/components/bank";
import { requireUser } from "@/lib/supabase/server";
import DepotClient from "./DepotClient";

export const metadata = { title: "Dépôt de chèque" };

export default async function Depot() {
  const { supabase } = await requireUser();
  // libère les chèques arrivés à échéance avant d'afficher
  await supabase.rpc("liberer_cheques");
  const [{ data: comptes }, { data: depots }] = await Promise.all([
    supabase.from("accounts").select("id, nom, type, solde").eq("ouvert", true).neq("type", "credit").order("created_at"),
    supabase.from("cheque_deposits").select("*, accounts(nom)").order("created_at", { ascending: false }).limit(30),
  ]);
  return (
    <>
      <BackLink />
      <PageHead title="Dépôt de chèque" sub="Photographiez le recto et le verso de votre chèque, c’est tout." />
      <DepotClient comptes={comptes || []} depots={depots || []} />
    </>
  );
}
