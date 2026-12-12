import Icon from "@/components/Icon";
import { BackLink } from "@/components/ui";
import { PageHead } from "@/components/bank";
import { requireUser } from "@/lib/supabase/server";
import { fmt, fmtSigned, fmtDate, typeCompte, nomComplet } from "@/lib/format";
import PrintButton from "./PrintButton";

export const metadata = { title: "Relevés de compte" };

const moisListe = (debut) => {
  const out = []; const now = new Date();
  for (let d = new Date(now.getFullYear(), now.getMonth(), 1); d >= new Date(debut.getFullYear(), debut.getMonth(), 1); d.setMonth(d.getMonth() - 1)) {
    out.push({ v: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`, l: new Intl.DateTimeFormat("fr-CA", { month: "long", year: "numeric" }).format(d) });
  }
  return out;
};

export default async function Releves({ searchParams }) {
  const sp = (await searchParams) || {};
  const { supabase, user } = await requireUser();
  const [{ data: comptes }, { data: profile }] = await Promise.all([
    supabase.from("accounts").select("*").order("created_at"),
    supabase.from("profiles").select("*").eq("id", user.id).single(),
  ]);
  const compte = (comptes || []).find((a) => a.id === sp.compte) || comptes?.[0];
  const premier = (comptes || []).reduce((d, a) => (new Date(a.created_at) < d ? new Date(a.created_at) : d), new Date());
  premier.setDate(premier.getDate() - 60);
  const mois = moisListe(premier);
  const m = mois.find((x) => x.v === sp.mois) ? sp.mois : mois[0].v;
  const [y, mo] = m.split("-").map(Number);
  const debut = new Date(y, mo - 1, 1), fin = new Date(y, mo, 1);

  const [{ data: txs }, { data: avant }] = await Promise.all([
    supabase.from("transactions").select("*").eq("account_id", compte.id).gte("created_at", debut.toISOString()).lt("created_at", fin.toISOString()).order("created_at"),
    supabase.from("transactions").select("solde_apres").eq("account_id", compte.id).lt("created_at", debut.toISOString()).order("created_at", { ascending: false }).limit(1),
  ]);
  const ouverture = Number(avant?.[0]?.solde_apres ?? 0);
  const credits = (txs || []).filter((t) => t.montant > 0).reduce((s, t) => s + Number(t.montant), 0);
  const debits = (txs || []).filter((t) => t.montant < 0).reduce((s, t) => s + Math.abs(Number(t.montant)), 0);
  const cloture = ouverture + credits - debits;
  const libMois = mois.find((x) => x.v === m)?.l;

  return (
    <>
      <BackLink />
      <PageHead title="Relevés de compte" sub="Consultez, imprimez ou enregistrez vos relevés mensuels en PDF." />
      <form className="filters card no-print" style={{ marginBottom: 16, padding: 14 }}>
        <div className="input" style={{ flex: "1 1 240px" }}><Icon name="payer" size={16} /><select name="compte" defaultValue={compte.id} aria-label="Compte">{(comptes || []).map((a) => <option key={a.id} value={a.id}>{a.nom} ({a.numero})</option>)}</select></div>
        <div className="input" style={{ flex: "1 1 180px" }}><Icon name="calendrier" size={16} /><select name="mois" defaultValue={m} aria-label="Mois">{mois.map((x) => <option key={x.v} value={x.v}>{x.l}</option>)}</select></div>
        <button className="btn sm">Afficher</button>
        <PrintButton />
      </form>

      <section className="card" style={{ padding: 24 }}>
        <div className="row between wrap" style={{ alignItems: "flex-start", gap: 16 }}>
          <div>
            <div className="logo" style={{ marginBottom: 6 }}>Polari Banq</div>
            <p className="small muted">Relevé de compte — {libMois}</p>
          </div>
          <div className="small" style={{ textAlign: "right" }}>
            <strong>{nomComplet(profile)}</strong><br />
            {profile?.adresse && <>{profile.adresse}<br /></>}
            {[profile?.ville, profile?.province, profile?.code_postal].filter(Boolean).join(" ")}
          </div>
        </div>
        <div className="divider" />
        <div className="recap" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", display: "grid" }}>
          <div style={{ display: "grid" }}><span className="xs">Compte</span><span>{compte.nom}</span></div>
          <div style={{ display: "grid" }}><span className="xs">Type</span><span>{typeCompte[compte.type]}</span></div>
          <div style={{ display: "grid" }}><span className="xs">Transit / compte</span><span className="mono">{compte.transit}-{compte.numero}</span></div>
          <div style={{ display: "grid" }}><span className="xs">Période</span><span>{fmtDate(debut)} au {fmtDate(new Date(fin - 1))}</span></div>
        </div>
        <div className="grid-3" style={{ margin: "16px 0", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))" }}>
          {[["Solde d’ouverture", ouverture], ["Crédits", credits], ["Débits", -debits], ["Solde de clôture", cloture]].map(([l, v]) => (
            <div key={l} className="card" style={{ padding: 12 }}><span className="xs muted">{l}</span><div className="amount">{l === "Débits" ? fmtSigned(v) : fmt(v)}</div></div>
          ))}
        </div>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Date</th><th>Description</th><th className="r">Retraits</th><th className="r">Dépôts</th><th className="r">Solde</th></tr></thead>
            <tbody>
              <tr><td className="muted">{fmtDate(debut, { day: "numeric", month: "short" })}</td><td className="muted">Solde reporté</td><td /><td /><td className="r amount">{fmt(ouverture)}</td></tr>
              {(txs || []).map((t) => (
                <tr key={t.id}>
                  <td className="muted" style={{ whiteSpace: "nowrap" }}>{fmtDate(t.created_at, { day: "numeric", month: "short" })}</td>
                  <td>{t.description}<div className="xs muted">Réf. {t.reference}</div></td>
                  <td className="r amount">{t.montant < 0 ? fmt(Math.abs(t.montant)) : ""}</td>
                  <td className="r amount brand">{t.montant > 0 ? fmt(t.montant) : ""}</td>
                  <td className="r amount">{fmt(t.solde_apres)}</td>
                </tr>
              ))}
              {!(txs || []).length && <tr><td colSpan={5} className="muted" style={{ textAlign: "center", padding: 24 }}>Aucune transaction pendant cette période.</td></tr>}
            </tbody>
          </table>
        </div>
        <p className="xs muted" style={{ marginTop: 16 }}>Vérifiez ce relevé et signalez toute erreur dans les 30 jours. Polari Banq — projet de démonstration, fonds fictifs.</p>
      </section>
    </>
  );
}
