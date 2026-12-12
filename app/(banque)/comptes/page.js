import Link from "next/link";
import Icon from "@/components/Icon";
import { BackLink } from "@/components/ui";
import { AccountRow, PageHead } from "@/components/bank";
import { requireUser } from "@/lib/supabase/server";
import { fmt } from "@/lib/format";

export const metadata = { title: "Comptes" };

export default async function Comptes() {
  const { supabase } = await requireUser();
  const { data: comptes } = await supabase.from("accounts").select("*").eq("ouvert", true).order("created_at");
  const groupes = [
    ["Comptes chèques", (comptes || []).filter((a) => a.type === "cheques")],
    ["Épargne et placements", (comptes || []).filter((a) => a.type === "epargne" || a.type === "celi")],
    ["Cartes de crédit", (comptes || []).filter((a) => a.type === "credit")],
  ].filter(([, l]) => l.length);
  const actifs = (comptes || []).filter((a) => a.type !== "credit").reduce((s, a) => s + Number(a.solde), 0);
  const dette = (comptes || []).filter((a) => a.type === "credit").reduce((s, a) => s + Math.abs(Math.min(0, Number(a.solde))), 0);

  return (
    <>
      <BackLink />
      <PageHead title="Mes comptes" sub={`Avoir : ${fmt(actifs)} · Solde dû sur cartes : ${fmt(dette)}`}>
        <Link href="/virements" className="btn ghost sm"><Icon name="envoyer" size={16} />Virement</Link>
        <Link href="/comptes/ouvrir" className="btn sm"><Icon name="plus" size={16} />Ouvrir un compte</Link>
      </PageHead>
      <div className="stack">
        {groupes.map(([titre, liste]) => (
          <section key={titre} className="card">
            <div className="card-head"><h2 className="h3">{titre}</h2><span className="small muted">{liste.length} compte{liste.length > 1 ? "s" : ""}</span></div>
            {liste.map((a) => <AccountRow key={a.id} a={a} />)}
          </section>
        ))}
      </div>
    </>
  );
}
