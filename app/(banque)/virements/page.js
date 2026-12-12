import Icon from "@/components/Icon";
import { BackLink } from "@/components/ui";
import { PageHead } from "@/components/bank";
import { requireUser } from "@/lib/supabase/server";
import { fmt, fmtDate } from "@/lib/format";
import VirementForm from "./VirementForm";

export const metadata = { title: "Virements entre comptes" };

export default async function Virements({ searchParams }) {
  const sp = (await searchParams) || {};
  const { supabase } = await requireUser();
  const [{ data: comptes }, { data: hist }] = await Promise.all([
    supabase.from("accounts").select("*").eq("ouvert", true).order("created_at"),
    supabase.from("transactions").select("*, accounts(nom)").in("type", ["virement", "paiement"]).lt("montant", 0).order("created_at", { ascending: false }).limit(8),
  ]);
  return (
    <>
      <BackLink />
      <PageHead title="Virement entre vos comptes" sub="Instantané et gratuit, 24 h sur 24." />
      <div className="grid-main">
        <VirementForm comptes={comptes || []} de={sp.de} vers={sp.vers} />
        <section className="card">
          <h2 className="h3" style={{ marginBottom: 6 }}>Virements récents</h2>
          {(hist || []).length === 0 ? <p className="small muted">Aucun virement pour l’instant.</p> : (
            <div className="list">{hist.map((t) => (
              <div key={t.id} className="list-item">
                <span className="pastille sm"><Icon name="envoyer" size={16} /></span>
                <span className="info"><strong>{t.description}</strong><span className="xs muted">De {t.accounts?.nom} · {fmtDate(t.created_at)}</span></span>
                <span className="amount">{fmt(Math.abs(t.montant))}</span>
              </div>
            ))}</div>
          )}
        </section>
      </div>
    </>
  );
}
