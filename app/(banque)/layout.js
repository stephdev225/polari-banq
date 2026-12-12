import Shell from "@/components/Shell";
import { requireUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function BanqueLayout({ children }) {
  const { supabase, user } = await requireUser();
  const [{ data: profile }, { count }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).single(),
    supabase.from("notifications").select("id", { count: "exact", head: true }).eq("lu", false),
  ]);
  return <Shell profile={{ ...profile, courriel: user.email }} unread={count || 0}>{children}</Shell>;
}
