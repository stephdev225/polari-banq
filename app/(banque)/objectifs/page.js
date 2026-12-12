import { BackLink } from "@/components/ui";
import { PageHead } from "@/components/bank";
import { requireUser } from "@/lib/supabase/server";
import ObjectifsClient from "./ObjectifsClient";

export const metadata = { title: "Objectifs d’épargne" };

export default async function Objectifs() {
  const { supabase } = await requireUser();
  const [{ data: objectifs }, { data: comptes }] = await Promise.all([
    supabase.from("goals").select("*").order("created_at"),
    supabase.from("accounts").select("id, nom, type, solde").eq("ouvert", true).neq("type", "credit").order("created_at"),
  ]);
  return (
    <>
      <BackLink />
      <PageHead title="Objectifs d’épargne" sub="Mettez de l’argent de côté pour vos projets, à la main ou automatiquement." />
      <ObjectifsClient objectifs={objectifs || []} comptes={comptes || []} />
    </>
  );
}
