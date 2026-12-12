"use client";
import { useRouter } from "next/navigation";
import Icon from "@/components/Icon";
import { supabaseBrowser } from "@/lib/supabase/client";

export default function LogoutButton() {
  const router = useRouter();
  return (
    <button className="btn ghost block danger" onClick={async () => { await supabaseBrowser().auth.signOut(); router.replace("/connexion"); router.refresh(); }}>
      <Icon name="sortie" size={18} />Se déconnecter
    </button>
  );
}
