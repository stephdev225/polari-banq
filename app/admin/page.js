import Link from "next/link";
import Icon from "@/components/Icon";
import { PageHead } from "@/components/bank";
import { requireUser } from "@/lib/supabase/server";
import { fmt, fmtDate, fmtDateTime } from "@/lib/format";

export const metadata = { title: "Tableau de bord" };

export default async function Admin({ searchParams }) {
  const sp = (await searchParams) || {};
  const q = (sp.q || "").toString().slice(0, 60);
  const filtre = sp.f === "demo" ? "demo" : sp.f === "tous" ? "tous" : "clients";
  const { supabase } = await requireUser();
  const [{ data: st, error }, { data: clients }] = await Promise.all([supabase.rpc("admin_stats"), supabase.rpc("admin_clients", { p_q: q || null })]);
  if (error) return null;
  const liste = (clients || []).filter((c) => filtre === "tous" || (filtre === "demo" ? c.demo : !c.demo));
  const KPI = [
    ["equipe", "Clients", st.clients, `+${st.nouveaux_7j} cette semaine · ${st.demos} démos actives`],
    ["payer", "Dépôts totaux", fmt(st.depots), `Crédit dû : ${fmt(st.credit_du)}`],
    ["stats", "Transactions aujourd’hui", st.tx_jour, `Volume : ${fmt(st.volume_jour)}`],
    ["alerte", "À surveiller", st.interac_attente + st.cheques_traitement, `${st.interac_attente} Interac en attente · ${st.cheques_traitement} chèques · ${st.cartes_gelees} cartes gelées`],
  ];
  return (
    <div className="stack" style={{ gap: 16 }}>
      <PageHead title="Tableau de bord" sub={`Données en direct · ${fmtDate(new Date(), { weekday: "long", day: "numeric", month: "long" })}`} />
      <div className="grid-3" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))" }}>
        {KPI.map(([i, t, v, s]) => (
          <section key={t} className="card stack" style={{ gap: 6 }}>
            <span className="row small muted" style={{ gap: 8 }}><Icon name={i} size={16} />{t}</span>
            <span className="h1 mono">{v}</span>
            <span className="xs muted">{s}</span>
          </section>
        ))}
      </div>
      <section className="card">
        <div className="card-head wrap">
          <h2 className="h3">Clients</h2>
          <form className="filters" action="/admin">
            <div className="input"><Icon name="recherche" size={16} /><input name="q" defaultValue={q} placeholder="Nom ou courriel" /></div>
            <div className="input"><select name="f" defaultValue={filtre}><option value="clients">Clients</option><option value="demo">Démos</option><option value="tous">Tous</option></select></div>
            <button className="btn sm">Filtrer</button>
          </form>
        </div>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Client</th><th>Inscrit</th><th>Comptes</th><th>Dernière activité</th><th className="r">Avoir</th><th /></tr></thead>
            <tbody>
              {liste.map((c) => (
                <tr key={c.id}>
                  <td><Link href={`/admin/clients/${c.id}`} className="strong">{[c.prenom, c.nom].filter(Boolean).join(" ") || "Sans nom"}</Link>
                    <div className="xs muted">{c.demo ? <span className="chip warn">Démo</span> : c.courriel}</div></td>
                  <td className="small">{fmtDate(c.created_at)}</td>
                  <td className="small">{c.nb_comptes}</td>
                  <td className="small">{c.derniere_activite ? fmtDateTime(c.derniere_activite) : "—"}</td>
                  <td className="r amount">{fmt(c.avoir)}</td>
                  <td className="r"><Link href={`/admin/clients/${c.id}`} className="btn ghost xs">Ouvrir</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
          {!liste.length && <p className="small muted" style={{ padding: 16, textAlign: "center" }}>Aucun résultat.</p>}
        </div>
      </section>
    </div>
  );
}
