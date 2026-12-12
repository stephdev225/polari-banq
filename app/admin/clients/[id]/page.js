import { notFound } from "next/navigation";
import { BackLink } from "@/components/ui";
import { PageHead } from "@/components/bank";
import { requireUser } from "@/lib/supabase/server";
import ClientAdmin from "./ClientAdmin";

export const metadata = { title: "Dossier client" };

export default async function DossierClient({ params }) {
  const { id } = await params;
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("admin_client", { p_id: id });
  if (error || !data) notFound();
  const p = data.profil;
  return (
    <>
      <BackLink href="/admin" label="Retour aux clients" />
      <PageHead title={[p.prenom, p.nom].filter(Boolean).join(" ") || "Client"} sub={p.demo ? "Compte de démonstration" : p.email} />
      <ClientAdmin d={data} id={id} />
    </>
  );
}
