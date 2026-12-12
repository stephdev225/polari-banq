import Link from "next/link";
import { notFound } from "next/navigation";
import Icon from "@/components/Icon";
import { BackLink } from "@/components/ui";
import { Gauge } from "@/components/bank";
import { requireUser } from "@/lib/supabase/server";
import { fmt, fmtSigned, fmtDate, iconCategorie, typeCompte, disponible } from "@/lib/format";
import CompteActions from "./CompteActions";

export const metadata = { title: "Détail du compte" };

const PERIODES = { "30": "30 derniers jours", "90": "90 derniers jours", "365": "12 derniers mois", "tout": "Tout l’historique" };

export default async function Compte({ params, searchParams }) {
  const { id } = await params;
  const sp = (await searchParams) || {};
  const { supabase } = await requireUser();
  const { data: a } = await supabase.from("accounts").select("*").eq("id", id).maybeSingle();
  if (!a) notFound();

  const periode = PERIODES[sp.p] ? sp.p : "90";
  const sens = ["entrees", "sorties"].includes(sp.sens) ? sp.sens : "tout";
  const q = (sp.q || "").toString().trim();
  let req = supabase.from("transactions").select("*").eq("account_id", id).order("created_at", { ascending: false }).limit(300);
  if (periode !== "tout") { const d = new Date(); d.setDate(d.getDate() - Number(periode)); req = req.gte("created_at", d.toISOString()); }
  if (sens === "entrees") req = req.gt("montant", 0);
  if (sens === "sorties") req = req.lt("montant", 0);
  if (q) req = req.or(`description.ilike.%${q.replace(/[%,()]/g, "")}%,categorie.ilike.%${q.replace(/[%,()]/g, "")}%`);
  const { data: txs } = await req;

  const credit = a.type === "credit";
  const entrees = (txs || []).filter((t) => t.montant > 0).reduce((s, t) => s + Number(t.montant), 0);
  const sorties = (txs || []).filter((t) => t.montant < 0).reduce((s, t) => s + Math.abs(Number(t.montant)), 0);

  // regroupement par jour
  const jours = [];
  for (const t of txs || []) {
    const j = fmtDate(t.created_at, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    const last = jours[jours.length - 1];
    if (last && last.j === j) last.l.push(t); else jours.push({ j, l: [t] });
  }

  return (
    <>
      <BackLink href="/comptes" label="Mes comptes" />
      <div className="grid-main" style={{ marginBottom: 16 }}>
        <section className="card stack" style={{ gap: 10 }}>
          <div className="row between wrap">
            <div>
              <p className="small muted">{typeCompte[a.type]}</p>
              <h1 className="h1">{a.nom}</h1>
            </div>
            <CompteActions compte={a} lignes={txs || []} />
          </div>
          <div>
            <p className="small muted">{credit ? "Solde dû" : "Solde disponible"}</p>
            <p className="big">{credit ? fmt(Math.abs(a.solde)) : fmt(a.solde)}</p>
          </div>
          {credit && (
            <div className="stack" style={{ gap: 6 }}>
              <div className="row between small"><span className="muted">Crédit utilisé</span><span className="strong">{fmt(Math.abs(Math.min(0, a.solde)))} / {fmt(a.limite_credit)}</span></div>
              <Gauge pct={(Math.abs(Math.min(0, a.solde)) / a.limite_credit) * 100} />
              <p className="xs muted">Crédit disponible : {fmt(disponible(a))} · Taux d’intérêt : {String(a.taux).replace(".", ",")} %</p>
            </div>
          )}
          <div className="row wrap" style={{ gap: 8 }}>
            {credit
              ? <Link href={`/virements?vers=${a.id}`} className="btn sm"><Icon name="payer" size={16} />Payer ma carte</Link>
              : <>
                  <Link href={`/virements?de=${a.id}`} className="btn sm"><Icon name="envoyer" size={16} />Virer</Link>
                  <Link href={`/interac?de=${a.id}`} className="btn ghost sm"><Icon name="courriel" size={16} />Interac</Link>
                  <Link href={`/factures?de=${a.id}`} className="btn ghost sm"><Icon name="note" size={16} />Payer une facture</Link>
                </>}
          </div>
        </section>
        <section className="card">
          <h2 className="h3" style={{ marginBottom: 10 }}>Renseignements du compte</h2>
          <div className="recap">
            <div><span>Institution</span><span className="mono">999</span></div>
            <div><span>Transit</span><span className="mono">{a.transit}</span></div>
            <div><span>Numéro de compte</span><span className="mono">{a.numero}</span></div>
            {!credit && Number(a.taux) > 0 && <div><span>Taux d’intérêt</span><span>{String(a.taux).replace(".", ",")} % / an</span></div>}
            <div><span>Ouvert le</span><span>{fmtDate(a.created_at)}</span></div>
          </div>
          <p className="xs muted" style={{ marginTop: 10 }}>Utilisez ces renseignements pour le dépôt direct de votre paie.</p>
        </section>
      </div>

      <section className="card">
        <div className="card-head wrap">
          <h2 className="h3">Transactions</h2>
          <span className="small muted">Entrées {fmt(entrees)} · Sorties {fmt(sorties)}</span>
        </div>
        <form className="filters no-print" style={{ marginBottom: 6 }}>
          <div className="input" style={{ flex: "1 1 220px" }}><Icon name="recherche" size={16} /><input name="q" defaultValue={q} placeholder="Rechercher…" aria-label="Rechercher" /></div>
          <div className="input"><select name="p" defaultValue={periode} aria-label="Période">{Object.entries(PERIODES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
          <div className="input"><select name="sens" defaultValue={sens} aria-label="Type"><option value="tout">Toutes</option><option value="entrees">Entrées</option><option value="sorties">Sorties</option></select></div>
          <button className="btn sm">Filtrer</button>
        </form>
        {jours.length === 0 ? <p className="muted small" style={{ padding: "18px 0" }}>Aucune transaction pour ces critères.</p> : jours.map((g) => (
          <div key={g.j}>
            <div className="day-head">{g.j}</div>
            <div className="list">
              {g.l.map((t) => (
                <Link key={t.id} href={`/transactions?id=${t.id}`} className="list-item">
                  <span className="pastille"><Icon name={iconCategorie(t.categorie)} size={18} /></span>
                  <span className="info"><strong>{t.description}</strong><span className="xs muted">{t.categorie}{t.contrepartie ? ` · ${t.contrepartie}` : ""}</span></span>
                  <span style={{ textAlign: "right" }}>
                    <span className={`amount ${t.montant > 0 ? "brand" : ""}`} style={{ display: "block" }}>{fmtSigned(t.montant)}</span>
                    <span className="xs muted mono">Solde {fmt(credit ? Math.abs(t.solde_apres) : t.solde_apres)}</span>
                  </span>
                </Link>
              ))}
            </div>
          </div>
        ))}
      </section>
    </>
  );
}
