"use client";
import { useState } from "react";
import Icon from "@/components/Icon";
import { Modal, Toggle, useRpc } from "@/components/ui";
import { fmt, fmtSigned, fmtDate, fmtDateTime, typeCompte, statutTx } from "@/lib/format";

export default function ClientAdmin({ d, id }) {
  const { run, loading } = useRpc();
  const [remb, setRemb] = useState(null);
  const [rejet, setRejet] = useState(null);
  const [motif, setMotif] = useState("");
  const [msg, setMsg] = useState(null);
  const p = d.profil;
  const avoir = d.comptes.filter((a) => a.type !== "credit").reduce((s, a) => s + Number(a.solde), 0);

  return (
    <div className="grid-main">
      <div className="stack">
        <section className="card">
          <div className="card-head"><h2 className="h3">Comptes</h2><span className="small muted">Avoir : <strong style={{ color: "var(--text)" }}>{fmt(avoir)}</strong></span></div>
          <div className="list">{d.comptes.map((a) => (
            <div key={a.id} className="list-item">
              <span className="info"><strong>{a.nom}</strong><span className="xs muted mono">{typeCompte[a.type]} · {a.transit}-{a.numero}{!a.ouvert ? " · fermé" : ""}</span></span>
              <span className="amount">{fmt(a.solde)}</span>
            </div>
          ))}</div>
        </section>

        <section className="card">
          <div className="card-head"><h2 className="h3">Transactions récentes</h2><span className="xs muted">60 dernières</span></div>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Date</th><th>Description</th><th>Compte</th><th className="r">Montant</th><th /></tr></thead>
              <tbody>{d.transactions.map((t) => (
                <tr key={t.id}>
                  <td className="small" style={{ whiteSpace: "nowrap" }}>{fmtDate(t.created_at, { day: "numeric", month: "short" })}</td>
                  <td><span className="small strong">{t.description}</span><div className="xs muted">{t.categorie}{statutTx[t.statut] ? ` · ${statutTx[t.statut]}` : ""} · réf. {t.reference}</div></td>
                  <td className="small">{t.compte}</td>
                  <td className={`r amount ${t.montant > 0 ? "brand" : ""}`}>{fmtSigned(t.montant)}</td>
                  <td className="r">{t.montant < 0 && t.statut === "complete" && <button className="btn ghost xs" onClick={() => { setRemb(t); setMotif(""); }}>Rembourser</button>}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </section>
      </div>

      <div className="stack">
        <section className="card stack" style={{ gap: 10 }}>
          <h2 className="h3">Profil</h2>
          <div className="recap">
            <div><span>Courriel</span><span style={{ wordBreak: "break-all" }}>{p.email || "—"}</span></div>
            <div><span>Téléphone</span><span>{p.telephone || "—"}</span></div>
            <div><span>Ville</span><span>{[p.ville, p.province].filter(Boolean).join(", ") || "—"}</span></div>
            <div><span>Client depuis</span><span>{fmtDate(p.created_at)}</span></div>
            <div><span>Dernière connexion</span><span>{p.last_sign_in_at ? fmtDateTime(p.last_sign_in_at) : "—"}</span></div>
          </div>
          <button className="btn ghost block" onClick={() => setMsg({ titre: "", message: "" })}><Icon name="courriel" size={16} />Envoyer un message</button>
        </section>

        <section className="card">
          <h2 className="h3" style={{ marginBottom: 6 }}>Cartes</h2>
          <div className="list">{d.cartes.map((c) => (
            <div key={c.id} className="list-item">
              <span className="info"><strong>{c.nom}</strong><span className="xs muted">•••• {c.last4} · exp. {c.expiration}</span></span>
              <span className="row small" style={{ gap: 8 }}>{c.gelee ? "Gelée" : "Active"}
                <Toggle on={c.gelee} label={`Geler ${c.nom}`} disabled={loading} onChange={(v) => run("admin_geler_carte", { p_card: c.id, p_gel: v, p_motif: v ? "Mesure de sécurité" : null }, { success: v ? "Carte gelée, client avisé" : "Carte réactivée" })} /></span>
            </div>
          ))}</div>
        </section>

        {d.cheques.length > 0 && (
          <section className="card">
            <h2 className="h3" style={{ marginBottom: 6 }}>Chèques mobiles</h2>
            <div className="list">{d.cheques.map((c) => (
              <div key={c.id} className="list-item">
                <span className="info"><strong>{c.emetteur} · {fmt(c.montant)}</strong><span className="xs muted">No {c.numero} · {fmtDateTime(c.created_at)} · {c.statut === "en_traitement" ? "en traitement" : c.statut === "depose" ? "déposé" : `refusé (${c.motif})`}</span></span>
                {c.statut === "en_traitement" && <button className="btn ghost xs danger" onClick={() => { setRejet(c); setMotif(""); }}>Refuser</button>}
              </div>
            ))}</div>
          </section>
        )}

        <section className="card">
          <h2 className="h3" style={{ marginBottom: 6 }}>Journal des interventions</h2>
          {!d.journal.length ? <p className="small muted">Aucune intervention.</p> : (
            <div className="list">{d.journal.map((j, i) => (
              <div key={i} className="list-item"><span className="info"><strong className="small">{j.action}</strong><span className="xs muted">{j.details} · {fmtDateTime(j.created_at)}</span></span></div>
            ))}</div>
          )}
        </section>
      </div>

      <Modal open={!!remb} onClose={() => setRemb(null)} title="Rembourser la transaction">
        {remb && (
          <form className="form" onSubmit={async (e) => { e.preventDefault(); const { data } = await run("admin_rembourser", { p_tx: remb.id, p_motif: motif }, { success: "Remboursement effectué, client avisé" }); if (data) setRemb(null); }}>
            <div className="recap"><div><span>Transaction</span><span>{remb.description}</span></div><div><span>Date</span><span>{fmtDateTime(remb.created_at)}</span></div><div><span>Montant</span><span className="amount">{fmt(Math.abs(remb.montant))}</span></div></div>
            <div className="field"><label htmlFor="mo">Motif</label><div className="input"><input id="mo" value={motif} onChange={(e) => setMotif(e.target.value)} placeholder="Ex. : Transaction non reconnue — fraude confirmée" autoFocus /></div></div>
            <button className="btn block" disabled={loading || motif.trim().length < 3}>Rembourser {fmt(Math.abs(remb.montant))}</button>
          </form>
        )}
      </Modal>
      <Modal open={!!rejet} onClose={() => setRejet(null)} title="Refuser le chèque">
        {rejet && (
          <form className="form" onSubmit={async (e) => { e.preventDefault(); const { data } = await run("admin_rejeter_cheque", { p_id: rejet.id, p_motif: motif }, { success: "Chèque refusé, client avisé" }); if (data) setRejet(null); }}>
            <div className="field"><label htmlFor="mr">Motif</label><div className="input"><input id="mr" value={motif} onChange={(e) => setMotif(e.target.value)} placeholder="Ex. : Image illisible, signature absente" autoFocus /></div></div>
            <button className="btn danger-btn block" disabled={loading || motif.trim().length < 3}>Refuser {fmt(rejet.montant)}</button>
          </form>
        )}
      </Modal>
      <Modal open={!!msg} onClose={() => setMsg(null)} title="Message au client">
        {msg && (
          <form className="form" onSubmit={async (e) => { e.preventDefault(); const { data } = await run("admin_message", { p_client: id, p_titre: msg.titre, p_message: msg.message }, { success: "Message envoyé dans ses notifications" }); if (data) setMsg(null); }}>
            <div className="field"><label htmlFor="mt">Titre</label><div className="input"><input id="mt" maxLength={80} value={msg.titre} onChange={(e) => setMsg({ ...msg, titre: e.target.value })} autoFocus /></div></div>
            <div className="field"><label htmlFor="mm">Message</label><div className="input"><textarea id="mm" rows={4} maxLength={500} value={msg.message} onChange={(e) => setMsg({ ...msg, message: e.target.value })} /></div></div>
            <button className="btn block" disabled={loading}>Envoyer</button>
          </form>
        )}
      </Modal>
    </div>
  );
}
