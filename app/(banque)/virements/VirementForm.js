"use client";
import { useMemo, useState } from "react";
import Icon from "@/components/Icon";
import { Modal, MoneyInput, parseMoney, useRpc } from "@/components/ui";
import { fmt, disponible, typeCompte } from "@/lib/format";

export default function VirementForm({ comptes, de: deInit, vers: versInit }) {
  const sources = comptes.filter((c) => c.type !== "credit");
  const [de, setDe] = useState(deInit && comptes.some((c) => c.id === deInit) ? deInit : sources[0]?.id || "");
  const [vers, setVers] = useState(versInit && comptes.some((c) => c.id === versInit) ? versInit : (comptes.find((c) => c.id !== (deInit || sources[0]?.id))?.id || ""));
  const [montant, setMontant] = useState("");
  const [note, setNote] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [fait, setFait] = useState(null);
  const { run, loading } = useRpc();

  const src = comptes.find((c) => c.id === de);
  const dst = comptes.find((c) => c.id === vers);
  const m = parseMoney(montant);
  const erreur = useMemo(() => {
    if (!de || !vers) return "Choisissez les comptes.";
    if (de === vers) return "Choisissez deux comptes différents.";
    if (m <= 0) return null;
    if (src && m > disponible(src)) return `Fonds insuffisants (disponible : ${fmt(disponible(src))}).`;
    return null;
  }, [de, vers, m, src]);

  const payerCarte = dst?.type === "credit";
  const soldeDu = payerCarte ? Math.abs(Math.min(0, Number(dst.solde))) : 0;

  const envoyer = async () => {
    const { data } = await run("virement_interne", { p_de: de, p_vers: vers, p_montant: m, p_note: note || null }, { success: "Virement effectué" });
    setConfirm(false);
    if (data) { setFait({ m, src: src.nom, dst: dst.nom }); setMontant(""); setNote(""); }
  };

  if (fait) return (
    <section className="card stack" style={{ textAlign: "center", justifyItems: "center" }}>
      <span className="pastille brand" style={{ width: 56, height: 56, borderRadius: 18 }}><Icon name="check" size={28} /></span>
      <h2 className="h2">Virement effectué</h2>
      <p className="muted">{fmt(fait.m)} de {fait.src} vers {fait.dst}. Les soldes sont déjà à jour.</p>
      <button className="btn ghost" onClick={() => setFait(null)}>Faire un autre virement</button>
    </section>
  );

  return (
    <section className="card">
      <form className="form" onSubmit={(e) => { e.preventDefault(); if (!erreur && m > 0) setConfirm(true); }}>
        <div className="field"><label htmlFor="de">De</label>
          <div className="input"><Icon name="payer" size={18} /><select id="de" value={de} onChange={(e) => setDe(e.target.value)}>
            {sources.map((c) => <option key={c.id} value={c.id}>{c.nom} ({c.numero}) — {fmt(c.solde)}</option>)}
          </select></div></div>
        <div className="field"><label htmlFor="vers">Vers</label>
          <div className="input"><Icon name="recevoir" size={18} /><select id="vers" value={vers} onChange={(e) => setVers(e.target.value)}>
            {comptes.filter((c) => c.id !== de).map((c) => <option key={c.id} value={c.id}>{c.nom} ({c.numero}) — {c.type === "credit" ? `dû ${fmt(Math.abs(Math.min(0, c.solde)))}` : fmt(c.solde)}</option>)}
          </select></div></div>
        <div className="field"><label htmlFor="montant">Montant</label><MoneyInput id="montant" value={montant} onChange={setMontant} />
          {payerCarte && soldeDu > 0 && (
            <div className="row wrap" style={{ gap: 6 }}>
              <button type="button" className="chip" onClick={() => setMontant(String(soldeDu).replace(".", ","))}>Solde total : {fmt(soldeDu)}</button>
              <button type="button" className="chip" onClick={() => setMontant(String(Math.max(10, Math.round(soldeDu * 3) / 100)).replace(".", ","))}>Paiement minimum</button>
            </div>
          )}</div>
        {!payerCarte && <div className="field"><label htmlFor="note">Note (facultatif)</label><div className="input"><input id="note" maxLength={60} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ex. : Épargne voyage" /></div></div>}
        {erreur && m > 0 && <div className="alert"><Icon name="alerte" size={18} />{erreur}</div>}
        <button className="btn block" disabled={!!erreur || m <= 0}>Continuer</button>
      </form>

      <Modal open={confirm} onClose={() => setConfirm(false)} title="Confirmer le virement">
        <div className="stack">
          <div className="recap">
            <div><span>De</span><span>{src?.nom} ({src?.numero})</span></div>
            <div><span>Vers</span><span>{dst?.nom} ({dst?.numero})</span></div>
            <div><span>Type</span><span>{payerCarte ? "Paiement de carte de crédit" : `Vers ${typeCompte[dst?.type] || ""}`}</span></div>
            <div><span>Montant</span><span className="amount">{fmt(m)}</span></div>
            <div><span>Date</span><span>Immédiatement</span></div>
          </div>
          <button className="btn block" onClick={envoyer} disabled={loading}>{loading ? "Traitement…" : `Confirmer ${fmt(m)}`}</button>
          <button className="btn ghost block" onClick={() => setConfirm(false)}>Modifier</button>
        </div>
      </Modal>
    </section>
  );
}
