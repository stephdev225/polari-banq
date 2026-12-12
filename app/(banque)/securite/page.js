import { BackLink } from "@/components/ui";
import { PageHead } from "@/components/bank";
import { requireUser } from "@/lib/supabase/server";
import SecuriteClient from "./SecuriteClient";

export const metadata = { title: "Sécurité" };

export default async function Securite({ searchParams }) {
  const sp = (await searchParams) || {};
  const { supabase, user } = await requireUser();
  const { data: sessions } = await supabase.rpc("mes_sessions");
  return (
    <>
      <BackLink />
      <PageHead title="Sécurité" sub="Face ID, double authentification, mot de passe et appareils connectés." />
      <SecuriteClient courriel={user.email} sessions={sessions || []} bienvenue={!!sp.bienvenue} derniereConnexion={user.last_sign_in_at} demo={!!user.is_anonymous} />
    </>
  );
}
