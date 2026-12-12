import Link from "next/link";
import Icon from "@/components/Icon";
import { AccountRow, TxRow, FluxChart, fluxParMois, Gauge } from "@/components/bank";
import { requireUser } from "@/lib/supabase/server";
import { fmt, fmtDate, DEPENSES, debutMois } from "@/lib/format";

export const metadata = { title: "Accueil" };

const salutation = () => {
  const h = Number(new Intl.DateTimeFormat("fr-CA", { hour: "numeric", hour12: false, timeZone: "America/Toronto" }).format(new Date()));
  return h < 12 ? "Bonjour" : h < 18 ? "Bon après-midi" : "Bonsoir";
};

export default async function Accueil() {
  const { supabase, user } = await requireUser();
  const depuis = new Date(); depuis.setMonth(depuis.getMonth() - 6); depuis.setDate(1);
  const [{ data: profile }, { data: comptes }, { data: recentes }, { data: hist }, { data: interac }, { data: programmes }, { data: budgets }, { data: depMois }, { data: objectifs }, { data: demandes }] = await Promise.all([
    supabase.from("profiles").select("prenom").eq("id", user.id).single(),
    supabase.from("accounts").select("*").eq("ouvert", true).order("created_at"),
    supabase.from("transactions").select("*, accounts(nom)").order("created_at", { ascending: false }).limit(7),
    supabase.from("transactions").select("montant, type, created_at, account_id").gte("created_at", depuis.toISOString()),
    supabase.from("interac_transfers").select("id, montant, expediteur_nom").eq("destinataire_id", user.id).eq("statut", "en_attente"),
    supabase.from("scheduled_payments").select("id, montant, date_paiement, payees(nom)").eq("statut", "programme").order("date_paiement").limit(3),
    supabase.from("budgets").select("categorie, limite"),
    supabase.from("transactions").select("montant, categorie").lt("montant", 0).in("type", DEPENSES).gte("created_at", debutMois()),
    supabase.from("goals").select("id, nom, icone, montant, cible").order("created_at").limit(3),
    supabase.from("interac_requests").select("id").eq("destinataire_id", user.id).eq("statut", "en_attente"),
  ]);

  const bancaires = (comptes || []).filter((a) => a.type !== "credit");
  const credits = (comptes || []).filter((a) => a.type === "credit");
  const actifs = bancaires.reduce((s, a) => s + Number(a.solde), 0);
  const dette = credits.reduce((s, a) => s + Math.abs(Math.min(0, Number(a.solde))), 0);
  const flux = fluxParMois(hist || []);
  const moisCourant = flux[flux.length - 1];
  const parCat = {};
  for (const t of depMois || []) parCat[t.categorie] = (parCat[t.categorie] || 0) + Math.abs(Number(t.montant));
  const totBudget = (budgets || []).reduce((s, b) => s + Number(b.limite), 0);
  const totDepBudget = (budgets || []).reduce((s, b) => s + (parCat[b.categorie] || 0), 0);
  const topBudgets = (budgets || []).map((b) => ({ ...b, dep: parCat[b.categorie] || 0 })).sort((a, b) => b.dep / b.limite - a.dep / a.limite).slice(0, 3);

  return (
    <div className="stack" style={{ gap: 18 }}>
      <div className="page-head" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="h1">{salutation()}, {profile?.prenom || "client"}</h1>
          <p className="muted">{fmtDate(new Date(), { weekday: "long", day: "numeric", month: "long" })}</p>
        </div>
        <Link href="/comptes/ouvrir" className="btn ghost sm"><Icon name="plus" size={16} />Ouvrir un compte</Link>
      </div>

      {(interac || []).length > 0 && (
        <Link href="/interac" className="alert ok" style={{ alignItems: "center" }}>
          <Icon name="courriel" size={20} />
          <span style={{ flex: 1 }}><strong>{interac.length} virement{interac.length > 1 ? "s" : ""} Interac à accepter</strong> — {interac.map((t) => `${t.expediteur_nom} (${fmt(t.montant)})`).join(", ")}</span>
          <Icon name="chevron" size={18} />
        </Link>
      )}

      {(demandes || []).length > 0 && (
        <Link href="/interac?onglet=demandes" className="alert warn" style={{ alignItems: "center" }}>
          <Icon name="demande" size={20} />
          <span style={{ flex: 1 }}><strong>{demandes.length} demande{demandes.length > 1 ? "s" : ""} d’argent à payer</strong></span>
          <Icon name="chevron" size={18} />
        </Link>
      )}

      <div className="hero">
        <div className="total-card">
          <span className="small" style={{ opacity: .8 }}>Avoir total dans vos comptes</span>
          <span className="big" style={{ fontSize: 34 }}>{fmt(actifs)}</span>
          <div className="stats">
            <div><span className="xs" style={{ opacity: .8 }}>Entrées ce mois-ci</span><div className="strong mono">{fmt(moisCourant.entrees)}</div></div>
            <div><span className="xs" style={{ opacity: .8 }}>Sorties ce mois-ci</span><div className="strong mono">{fmt(moisCourant.sorties)}</div></div>
          </div>
        </div>
        <div className="quick" aria-label="Actions rapides">
          <Link href="/virements"><span className="ic"><Icon name="envoyer" size={20} /></span>Virer</Link>
          <Link href="/interac"><span className="ic"><Icon name="courriel" size={20} /></span>Interac</Link>
          <Link href="/factures"><span className="ic"><Icon name="note" size={20} /></span>Payer</Link>
          <Link href="/depot"><span className="ic"><Icon name="camera" size={20} /></span>Déposer</Link>
        </div>
      </div>

      <div className="grid-main">
        <div className="stack">
          <section className="card" aria-labelledby="t-comptes">
            <div className="card-head"><h2 id="t-comptes" className="h3">Comptes bancaires</h2><Link href="/comptes" className="link">Tout voir</Link></div>
            {bancaires.map((a) => <AccountRow key={a.id} a={a} />)}
          </section>
          {credits.length > 0 && (
            <section className="card" aria-labelledby="t-credit">
              <div className="card-head"><h2 id="t-credit" className="h3">Cartes de crédit</h2><span className="small muted">Solde dû : <strong style={{ color: "var(--text)" }}>{fmt(dette)}</strong></span></div>
              {credits.map((a) => <AccountRow key={a.id} a={a} />)}
            </section>
          )}
          <section className="card" aria-labelledby="t-tx">
            <div className="card-head"><h2 id="t-tx" className="h3">Activité récente</h2><Link href="/transactions" className="link">Toutes les transactions</Link></div>
            <div className="list">{(recentes || []).map((t) => <TxRow key={t.id} t={t} compte={t.accounts?.nom} />)}</div>
          </section>
        </div>

        <div className="stack">
          <section className="card" aria-labelledby="t-flux">
            <div className="card-head wrap"><h2 id="t-flux" className="h3">Entrées et sorties</h2><div className="legend"><span><i />Entrées</span><span><i className="soft" />Sorties</span></div></div>
            <FluxChart data={flux} />
          </section>
          <section className="card" aria-labelledby="t-budget">
            <div className="card-head"><h2 id="t-budget" className="h3">Budget du mois</h2><Link href="/budget" className="link">Détails</Link></div>
            {totBudget > 0 ? (
              <div className="stack" style={{ gap: 12 }}>
                <div><div className="row between small"><span className="muted">{fmt(totDepBudget)} sur {fmt(totBudget)}</span><strong>{Math.round((totDepBudget / totBudget) * 100)} %</strong></div><div style={{ marginTop: 6 }}><Gauge pct={(totDepBudget / totBudget) * 100} /></div></div>
                {topBudgets.map((b) => (
                  <div key={b.categorie} className="row between small"><span>{b.categorie}</span><span className={b.dep > b.limite ? "danger strong" : "muted"}>{fmt(b.dep)} / {fmt(b.limite)}</span></div>
                ))}
              </div>
            ) : <p className="small muted">Aucun budget. <Link href="/budget" className="link">Créer un budget</Link></p>}
          </section>
          <section className="card" aria-labelledby="t-obj">
            <div className="card-head"><h2 id="t-obj" className="h3">Objectifs d’épargne</h2><Link href="/objectifs" className="link">Gérer</Link></div>
            {(objectifs || []).length ? (
              <div className="stack" style={{ gap: 12 }}>{objectifs.map((g) => (
                <Link key={g.id} href="/objectifs" className="row" style={{ gap: 10 }}>
                  <span className="pastille sm brand"><Icon name={g.icone} size={16} /></span>
                  <span style={{ flex: 1, minWidth: 0, display: "grid", gap: 5 }}>
                    <span className="row between small"><strong>{g.nom}</strong><span className="muted">{fmt(g.montant)} / {fmt(g.cible)}</span></span>
                    <Gauge pct={(g.montant / g.cible) * 100} warn={false} />
                  </span>
                </Link>
              ))}</div>
            ) : <p className="small muted">Aucun objectif. <Link href="/objectifs" className="link">En créer un</Link></p>}
          </section>
          <section className="card" aria-labelledby="t-prog">
            <div className="card-head"><h2 id="t-prog" className="h3">Paiements à venir</h2><Link href="/factures" className="link">Gérer</Link></div>
            {(programmes || []).length === 0 ? (
              <p className="small muted">Aucun paiement programmé. <Link href="/factures" className="link">Programmer une facture</Link></p>
            ) : (
              <div className="list">{programmes.map((p) => (
                <div key={p.id} className="list-item">
                  <span className="pastille sm"><Icon name="calendrier" size={16} /></span>
                  <span className="info"><strong>{p.payees?.nom}</strong><span className="xs muted">{fmtDate(p.date_paiement + "T12:00:00")}</span></span>
                  <span className="amount">{fmt(p.montant)}</span>
                </div>
              ))}</div>
            )}
          </section>
          <Link href="/securite" className="card row" style={{ gap: 12 }}>
            <span className="pastille brand"><Icon name="empreinte" size={20} /></span>
            <span style={{ flex: 1 }}><strong className="strong">Face ID et sécurité</strong><br /><span className="small muted">Connexion biométrique, appareils, mot de passe</span></span>
            <Icon name="chevron" size={17} className="muted" />
          </Link>
        </div>
      </div>
    </div>
  );
}
