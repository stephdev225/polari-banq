import { BackLink } from "@/components/ui";
import { PageHead } from "@/components/bank";
import { requireUser } from "@/lib/supabase/server";
import NotifsClient from "./NotifsClient";

export const metadata = { title: "Notifications" };

export default async function Notifications() {
  const { supabase } = await requireUser();
  const { data } = await supabase.from("notifications").select("*").order("created_at", { ascending: false }).limit(100);
  return (
    <>
      <BackLink />
      <PageHead title="Notifications" sub="Alertes de transactions, virements reçus et activité de sécurité." />
      <NotifsClient items={data || []} />
    </>
  );
}
