"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Icon from "@/components/Icon";
import { Empty, Modal, MoneyInput, parseMoney, useRpc, useToast } from "@/components/ui";
import { supabaseBrowser } from "@/lib/supabase/client";
import { fmt, fmtDate, disponible } from "@/lib/format";

const FOURNISSEURS = [
  ["Hydro-Québec", "Électricité"], ["Vidéotron", "Télécom"], ["Bell Canada", "Télécom"], ["Fizz", "Télécom"],
  ["Énergir", "Énergie"], ["Ville de Québec — taxes", "Taxes"], ["Revenu Québec", "Impôts"], ["Agence du revenu du Canada", "Impôts"],
  ["Desjardins Assurances", "Assurances"], ["Intact Assurance", "Assurances"], ["SAAQ", "Transport"], ["Gestion Laurier — loyer", "Logement"],
];
const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

export default function FacturesClient({ comptes, payees, programmes, hist, deInit }) {
  const sources = comptes.filter((c) => c.type !== "credit" || true);
  const [payee, setPayee] = useState(payees[0]?.id || "");
  const [de, setDe] = useState(deInit && sources.some((c) => c.id === deInit) ? deInit : sources[0]?.id || "");
  const [montant, setMontant] = useState("");
  const [date, setDate] = useState(today());
  const [freq, setFreq] = useState("unique");
  const [confirm, setConfirm] = useState(false);
  const [ajout, setAjout] = useState(null);
  const { run, loading } = useRpc();
  const toast = useToast();
  const router = useRouter();
  const sb = supabaseBrowser();

  const p = payees.find((x) => x.id === payee);
  const src = sources.find((x) => x.id === de);
  const m = parseMoney(montant);
  const differe = date > today() || freq === "mensuelle";
  let erreur = null;
  if (!p) erreur = "Ajoutez d’abord un fournisseur.";
  else if (!differe && src && m > disponible(src)) erreur = `Fonds insuffisants (disponible : ${fmt(disponible(src))}).`;

  const payer = async () => {
    const { data } = await run("payer_facture", { p_de: de, p_payee: payee, p_montant: m, p_date: date, p_frequence: freq },
      { success: (d) => d.statut === "paye" ? `${p.nom} payé : ${fmt(m)}` : `Paiement programmé le ${fmtDate(date + "T12:00:00")}` });
    setConfirm(false);
    if (data) setMontant("");
  };

  const sauverPayee = async (e) => {
    e.preventDefault();
    const nom = ajout.nom.trim(), numero = ajout.numero_client.replace(/\s/g, "");
    if (nom.length < 2) return toast("Choisissez un fournisseur", "err");
    if (!/^[A-Za-z0-9-]{5,20}$/.test(numero)) return toast("Numéro de client : 5 à 20 caractères (lettres, chiffres)", "err");
    const { data: { user } } = await sb.auth.getUser();
    const { data, error } = ajout.id
      ? await sb.from("payees").update({ nom, numero_client: numero, categorie: ajout.categorie }).eq("id", ajout.id).select().single()
      : await sb.from("payees").insert({ user_id: user.id, nom, numero_client: numero, categorie: ajout.categorie || "Factures" }).select().single();
    if (error) return toast(error.message, "err");
    toast(ajout.id ? "Fournisseur modifié" : `${nom} ajouté`);
    if (!ajout.id && data) setPayee(data.id);
    setAjout(null); router.refresh();
  };
  const supprimer = async (x) => {
    if (!confirm(`Supprimer ${x.nom} ? Les paiements programmés vers ce fournisseur seront annulés.`)) return;
    const { error } = await sb.from("payees").delete().eq("id", x.id);
    if (error) return toast(error.message, "err");
    toast("Fournisseur supprimé"); router.refresh();
  };

  return (
    <div className="stack">
      <div className="grid-main">
        <section className="card">
          <h2 className="h3" style={{ marginBottom: 12 }}>Payer une facture</h2>
          {!payees.length ? (
            <Empty icon="note" title="Aucun fournisseur">Ajoutez Hydro-Québec, Vidéotron ou un autre fournisseur pour commencer.
              <button className="btn sm" style={{ marginTop: 8 }} onClick={() => setAjout({ nom: "", numero_client: "", categorie: "Factures" })}><Icon name="plus" size={16} />Ajouter un fournisseur</button>
            </Empty>
          ) : (
            <form className="form" onSubmit={(e) => { e.preventDefault(); if (!erreur && m > 0) setConfirm(true); }}>
              <div className="field"><label htmlFor="payee">Fournisseur</label>
                <div className="input"><Icon name="note" size={18} /><select id="payee" value={payee} onChange={(e) => setPayee(e.target.value)}>
                  {payees.map((x) => <option key={x.id} value={x.id}>{x.nom} — no {x.numero_client}</option>)}
                </select></div></div>
              <div className="form-row two">
                <div className="field"><label htmlFor="de">Depuis</label>
                  <div className="input"><select id="de" value={de} onChange={(e) => setDe(e.target.value)}>
                    {sources.map((c) => <option key={c.id} value={c.id}>{c.nom} — {c.type === "credit" ? `disp. ${fmt(disponible(c))}` : fmt(c.solde)}</option>)}
                  </select></div></div>
                <div className="field"><label htmlFor="m">Montant</label><MoneyInput id="m" value={montant} onChange={setMontant} /></div>
              </div>
              <div className="form-row two">
                <div className="field"><label htmlFor="date">Date du paiement</label><div className="input"><Icon name="calendrier" size={18} /><input id="date" type="date" min={today()} value={date} onChange={(e) => setDate(e.target.value)} /></div></div>
                <div className="field"><label htmlFor="freq">Fréquence</label><div className="input"><select id="freq" value={freq} onChange={(e) => setFreq(e.target.value)}><option value="unique">Une seule fois</option><option value="mensuelle">Chaque mois</option></select></div></div>
              </div>
              {erreur && m > 0 && <div className="alert"><Icon name="alerte" size={18} />{erreur}</div>}
              <button className="btn block" disabled={!!erreur || m <= 0}>{differe ? "Programmer le paiement" : "Payer maintenant"}</button>
            </form>
          )}
        </section>

        <section className="card">
          <div className="card-head"><h2 className="h3">Mes fournisseurs</h2><button className="btn sm" onClick={() => setAjout({ nom: "", numero_client: "", categorie: "Factures" })}><Icon name="plus" size={16} />Ajouter</button></div>
          {!payees.length ? <p className="small muted">Aucun fournisseur enregistré.</p> : (
            <div className="list">{payees.map((x) => (
              <div key={x.id} className="list-item">
                <span className="pastille sm brand"><Icon name="note" size={16} /></span>
                <span className="info"><strong>{x.nom}</strong><span className="xs muted mono">No {x.numero_client} · {x.categorie}</span></span>
                <button className="btn ghost xs" onClick={() => setAjout({ ...x })} aria-label={`Modifier ${x.nom}`}><Icon name="modifier" size={14} /></button>
                <button className="btn ghost xs" onClick={() => supprimer(x)} aria-label={`Supprimer ${x.nom}`}><Icon name="poubelle" size={14} /></button>
              </div>
            ))}</div>
          )}
        </section>
      </div>

      <div className="grid-2">
        <section className="card">
          <h2 className="h3" style={{ marginBottom: 6 }}>Paiements programmés</h2>
          {!programmes.length ? <p className="small muted">Aucun paiement programmé.</p> : (
            <div className="list">{programmes.map((s) => (
              <div key={s.id} className="list-item">
                <span className="pastille sm"><Icon name="calendrier" size={16} /></span>
                <span className="info"><strong>{s.payees?.nom}</strong><span className="xs muted">{fmtDate(s.date_paiement + "T12:00:00")} · {s.frequence === "mensuelle" ? "Chaque mois" : "Une fois"} · {s.accounts?.nom}</span></span>
                <span style={{ display: "grid", justifyItems: "end", gap: 4 }}>
                  <span className="amount">{fmt(s.montant)}</span>
                  {s.statut === "echoue" ? <span className="chip ko">Refusé</span>
                    : <button className="btn ghost xs" onClick={() => { if (confirm("Annuler ce paiement programmé ?")) run("annuler_paiement_programme", { p_id: s.id }, { success: "Paiement annulé" }); }}>Annuler</button>}
                </span>
              </div>
            ))}</div>
          )}
        </section>
        <section className="card">
          <h2 className="h3" style={{ marginBottom: 6 }}>Historique des paiements</h2>
          {!hist.length ? <p className="small muted">Aucun paiement de facture.</p> : (
            <div className="list">{hist.map((t) => (
              <div key={t.id} className="list-item">
                <span className="pastille sm"><Icon name="check" size={16} /></span>
                <span className="info"><strong>{t.description}</strong><span className="xs muted">{fmtDate(t.created_at)} · {t.accounts?.nom} · Réf. {t.reference}</span></span>
                <span className="amount">{fmt(Math.abs(t.montant))}</span>
              </div>
            ))}</div>
          )}
        </section>
      </div>

      <Modal open={confirm} onClose={() => setConfirm(false)} title={differe ? "Confirmer la programmation" : "Confirmer le paiement"}>
        <div className="stack">
          <div className="recap">
            <div><span>Fournisseur</span><span>{p?.nom}</span></div>
            <div><span>No de client</span><span className="mono">{p?.numero_client}</span></div>
            <div><span>Depuis</span><span>{src?.nom}</span></div>
            <div><span>Date</span><span>{date === today() ? "Aujourd’hui" : fmtDate(date + "T12:00:00")}</span></div>
            <div><span>Fréquence</span><span>{freq === "mensuelle" ? "Chaque mois" : "Une seule fois"}</span></div>
            <div><span>Montant</span><span className="amount">{fmt(m)}</span></div>
          </div>
          <button className="btn block" onClick={payer} disabled={loading}>{loading ? "Traitement…" : "Confirmer"}</button>
          <button className="btn ghost block" onClick={() => setConfirm(false)}>Modifier</button>
        </div>
      </Modal>

      <Modal open={!!ajout} onClose={() => setAjout(null)} title={ajout?.id ? "Modifier le fournisseur" : "Ajouter un fournisseur"}>
        {ajout && (
          <form className="form" onSubmit={sauverPayee}>
            <div className="field"><label htmlFor="fn">Fournisseur</label>
              <div className="input"><input id="fn" list="fournisseurs" value={ajout.nom} autoFocus placeholder="Rechercher : Hydro-Québec, Vidéotron…"
                onChange={(e) => { const f = FOURNISSEURS.find(([n]) => n === e.target.value); setAjout({ ...ajout, nom: e.target.value, categorie: f ? f[1] : ajout.categorie }); }} /></div>
              <datalist id="fournisseurs">{FOURNISSEURS.map(([n]) => <option key={n} value={n} />)}</datalist></div>
            <div className="field"><label htmlFor="fnum">Numéro de client (sur votre facture)</label><div className="input"><input id="fnum" value={ajout.numero_client} onChange={(e) => setAjout({ ...ajout, numero_client: e.target.value })} placeholder="Ex. : 2984 1100 4521" /></div></div>
            <div className="field"><label htmlFor="fcat">Catégorie</label><div className="input"><select id="fcat" value={ajout.categorie} onChange={(e) => setAjout({ ...ajout, categorie: e.target.value })}>
              {["Factures", "Électricité", "Énergie", "Télécom", "Logement", "Assurances", "Taxes", "Impôts", "Transport", "Autre"].map((c) => <option key={c}>{c}</option>)}
            </select></div></div>
            <button className="btn block">Enregistrer</button>
          </form>
        )}
      </Modal>
    </div>
  );
}
