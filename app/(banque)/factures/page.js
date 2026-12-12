import { BackLink } from "@/components/ui";
import { PageHead } from "@/components/bank";
import { requireUser } from "@/lib/supabase/server";
import FacturesClient from "./FacturesClient";

export const metadata = { title: "Paiement de factures" };

export default async function Factures({ searchParams }) {
  const sp = (await searchParams) || {};
  const { supabase } = await requireUser();
  const [{ data: comptes }, { data: payees }, { data: programmes }, { data: hist }] = await Promise.all([
    supabase.from("accounts").select("*").eq("ouvert", true).order("created_at"),
    supabase.from("payees").select("*").order("nom"),
    supabase.from("scheduled_payments").select("*, payees(nom), accounts(nom)").in("statut", ["programme", "echoue"]).order("date_paiement"),
    supabase.from("transactions").select("*, accounts(nom)").eq("type", "facture").order("created_at", { ascending: false }).limit(15),
  ]);
  return (
    <>
      <BackLink />
      <PageHead title="Paiement de factures" sub="Payez vos fournisseurs maintenant ou programmez vos paiements." />
      <FacturesClient comptes={comptes || []} payees={payees || []} programmes={programmes || []} hist={hist || []} deInit={sp.de} />
    </>
  );
}
