"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Icon from "@/components/Icon";
import { Empty, Modal, MoneyInput, parseMoney, useRpc, useToast } from "@/components/ui";
import { supabaseBrowser } from "@/lib/supabase/client";
import { fmt, fmtDateTime } from "@/lib/format";

const STATUT = { depose: ["Déposé", "ok"], en_attente: ["En attente", "warn"], annule: ["Annulé", ""], refuse: ["Refusé", "ko"] };

export default function InteracClient({ comptes, contacts, envoyes, recus, deInit, ongletInit, demandes = [], uid }) {
  const aAccepter = recus.filter((t) => t.statut === "en_attente");
  const aPayer = demandes.filter((d) => d.destinataire_id === uid && d.statut === "en_attente");
  const [onglet, setOnglet] = useState(ongletInit || (aAccepter.length ? "recus" : aPayer.length ? "demandes" : "envoyer"));
  const ONGLETS = [
    ["envoyer", "Envoyer"],
    ["demandes", `Demander${aPayer.length ? ` (${aPayer.length})` : ""}`],
    ["recus", `Reçus${aAccepter.length ? ` (${aAccepter.length})` : ""}`],
    ["envoyes", "Envoyés"],
    ["contacts", "Contacts"],
  ];
  return (
    <div className="stack">
      <div className="tabs" role="tablist" style={{ maxWidth: 680 }}>
        {ONGLETS.map(([k, l]) => <button key={k} role="tab" aria-selected={onglet === k} className={onglet === k ? "on" : ""} onClick={() => setOnglet(k)}>{l}</button>)}
      </div>
      {onglet === "envoyer" && <Envoyer comptes={comptes} contacts={contacts} deInit={deInit} />}
      {onglet === "demandes" && <Demandes comptes={comptes} contacts={contacts} demandes={demandes} uid={uid} />}
      {onglet === "recus" && <Recus recus={recus} comptes={comptes} />}
      {onglet === "envoyes" && <Envoyes envoyes={envoyes} />}
      {onglet === "contacts" && <Contacts contacts={contacts} />}
    </div>
  );
}

function Envoyer({ comptes, contacts, deInit }) {
  const [de, setDe] = useState(deInit && comptes.some((c) => c.id === deInit) ? deInit : comptes[0]?.id || "");
  const [contactId, setContactId] = useState(contacts[0]?.id || "nouveau");
  const [nom, setNom] = useState("");
  const [courriel, setCourriel] = useState("");
  const [montant, setMontant] = useState("");
  const [message, setMessage] = useState("");
  const [question, setQuestion] = useState("");
  const [reponse, setReponse] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [resultat, setResultat] = useState(null);
  const { run, loading } = useRpc();

  const c = contacts.find((x) => x.id === contactId);
  const dest = c ? { nom: c.nom, courriel: c.courriel } : { nom: nom.trim(), courriel: courriel.trim().toLowerCase() };
  const src = comptes.find((x) => x.id === de);
  const m = parseMoney(montant);
  let erreur = null;
  if (!dest.nom || !/^\S+@\S+\.\S+$/.test(dest.courriel)) erreur = "Indiquez le nom et un courriel valide du destinataire.";
  else if (m > 3000) erreur = "Maximum 3 000 $ par virement Interac.";
  else if (src && m > Number(src.solde)) erreur = `Fonds insuffisants (disponible : ${fmt(src.solde)}).`;
  else if ((question && !reponse) || (!question && reponse)) erreur = "Remplissez la question et la réponse de sécurité, ou laissez les deux vides.";

  const envoyer = async () => {
    const { data } = await run("envoyer_interac", {
      p_de: de, p_courriel: dest.courriel, p_nom: dest.nom, p_montant: m, p_message: message || null,
      p_question: question || null, p_reponse: reponse || null,
    }, { success: (d) => d.statut === "depose" ? `${fmt(m)} déposés chez ${dest.nom}` : "Virement envoyé — en attente d’acceptation" });
    setConfirm(false);
    if (data) { setResultat({ ...data, m, dest }); setMontant(""); setMessage(""); setQuestion(""); setReponse(""); }
  };

  if (resultat) return (
    <section className="card stack" style={{ textAlign: "center", justifyItems: "center", maxWidth: 560 }}>
      <span className="pastille brand" style={{ width: 56, height: 56, borderRadius: 18 }}><Icon name="check" size={28} /></span>
      <h2 className="h2">{resultat.statut === "depose" ? "Argent déposé" : "Virement envoyé"}</h2>
      <p className="muted">
        {resultat.statut === "depose"
          ? `${fmt(resultat.m)} ont été déposés automatiquement dans le compte de ${resultat.dest.nom}.`
          : `${resultat.dest.nom} (${resultat.dest.courriel}) devra répondre à votre question de sécurité pour recevoir ${fmt(resultat.m)}. Vous pouvez annuler tant qu’il n’est pas accepté.`}
      </p>
      <button className="btn ghost" onClick={() => setResultat(null)}>Envoyer un autre virement</button>
    </section>
  );

  return (
    <div className="grid-main">
      <section className="card">
        <form className="form" onSubmit={(e) => { e.preventDefault(); if (!erreur && m > 0) setConfirm(true); }}>
          <div className="field"><label htmlFor="contact">Destinataire</label>
            <div className="input"><Icon name="profil" size={18} /><select id="contact" value={contactId} onChange={(e) => setContactId(e.target.value)}>
              {contacts.map((x) => <option key={x.id} value={x.id}>{x.nom} — {x.courriel}</option>)}
              <option value="nouveau">+ Nouveau destinataire</option>
            </select></div></div>
          {!c && (
            <div className="form-row two">
              <div className="field"><label htmlFor="dnom">Nom</label><div className="input"><input id="dnom" value={nom} onChange={(e) => setNom(e.target.value)} placeholder="Marc Tremblay" /></div></div>
              <div className="field"><label htmlFor="dmail">Courriel</label><div className="input"><input id="dmail" type="email" value={courriel} onChange={(e) => setCourriel(e.target.value)} placeholder="marc@courriel.ca" /></div></div>
            </div>
          )}
          <div className="form-row two">
            <div className="field"><label htmlFor="de">Depuis</label>
              <div className="input"><select id="de" value={de} onChange={(e) => setDe(e.target.value)}>
                {comptes.map((x) => <option key={x.id} value={x.id}>{x.nom} — {fmt(x.solde)}</option>)}
              </select></div></div>
            <div className="field"><label htmlFor="m">Montant</label><MoneyInput id="m" value={montant} onChange={setMontant} /></div>
          </div>
          <div className="field"><label htmlFor="msg">Message (facultatif)</label><div className="input"><input id="msg" maxLength={140} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Ex. : Loyer de décembre" /></div></div>
          <details>
            <summary className="small strong" style={{ cursor: "pointer", padding: "4px 0" }}>Question de sécurité (requise si le destinataire n’a pas le dépôt automatique)</summary>
            <div className="form" style={{ marginTop: 10 }}>
              <div className="field"><label htmlFor="q">Question</label><div className="input"><input id="q" maxLength={80} value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Ex. : Nom de notre restaurant préféré ?" /></div></div>
              <div className="field"><label htmlFor="r">Réponse</label><div className="input"><input id="r" maxLength={40} value={reponse} onChange={(e) => setReponse(e.target.value)} /></div>
                <span className="hint">Ne la donnez jamais dans le message. Elle n’est pas sensible à la casse.</span></div>
            </div>
          </details>
          {erreur && (m > 0 || nom || courriel) && <div className="alert"><Icon name="alerte" size={18} />{erreur}</div>}
          <button className="btn block" disabled={!!erreur || m <= 0}>Continuer</button>
        </form>
      </section>
      <section className="card stack" style={{ gap: 10, alignContent: "start" }}>
        <h2 className="h3">Comment ça marche</h2>
        <p className="small muted">Si le destinataire est client Polari avec le dépôt automatique, l’argent arrive instantanément. Sinon, il reçoit une notification et doit répondre à votre question de sécurité.</p>
        <div className="recap"><div><span>Frais</span><span>Gratuit</span></div><div><span>Maximum par virement</span><span>3 000 $</span></div><div><span>Maximum par jour</span><span>3 000 $</span></div></div>
      </section>

      <Modal open={confirm} onClose={() => setConfirm(false)} title="Confirmer le virement Interac">
        <div className="stack">
          <div className="recap">
            <div><span>À</span><span>{dest.nom}</span></div>
            <div><span>Courriel</span><span>{dest.courriel}</span></div>
            <div><span>Depuis</span><span>{src?.nom}</span></div>
            {message && <div><span>Message</span><span>{message}</span></div>}
            {question && <div><span>Question</span><span>{question}</span></div>}
            <div><span>Montant</span><span className="amount">{fmt(m)}</span></div>
          </div>
          <button className="btn block" onClick={envoyer} disabled={loading}>{loading ? "Envoi…" : `Envoyer ${fmt(m)}`}</button>
          <button className="btn ghost block" onClick={() => setConfirm(false)}>Modifier</button>
        </div>
      </Modal>
    </div>
  );
}

function Recus({ recus, comptes }) {
  const [sel, setSel] = useState(null);
  const [reponse, setReponse] = useState("");
  const [vers, setVers] = useState(comptes[0]?.id || "");
  const { run, loading } = useRpc();
  if (!recus.length) return <section className="card"><Empty icon="courriel" title="Aucun virement reçu">Les virements Interac envoyés à votre courriel apparaîtront ici.</Empty></section>;
  return (
    <section className="card">
      <div className="list">
        {recus.map((t) => (
          <div key={t.id} className="list-item">
            <span className="pastille brand"><Icon name="recevoir" size={18} /></span>
            <span className="info"><strong>De {t.expediteur_nom}</strong><span className="xs muted">{fmtDateTime(t.created_at)}{t.message ? ` · « ${t.message} »` : ""}</span></span>
            <span style={{ textAlign: "right", display: "grid", gap: 4, justifyItems: "end" }}>
              <span className="amount brand">+{fmt(t.montant)}</span>
              {t.statut === "en_attente"
                ? <span className="row" style={{ gap: 6 }}>
                    <button className="btn xs" onClick={() => { setSel(t); setReponse(""); }}>Accepter</button>
                    <button className="btn ghost xs" onClick={() => run("refuser_interac", { p_id: t.id }, { success: "Virement refusé, l’expéditeur est remboursé" })}>Refuser</button>
                  </span>
                : <span className={`chip ${STATUT[t.statut][1]}`}>{STATUT[t.statut][0]}</span>}
            </span>
          </div>
        ))}
      </div>
      <Modal open={!!sel} onClose={() => setSel(null)} title="Déposer le virement">
        {sel && (
          <form className="form" onSubmit={async (e) => { e.preventDefault(); const { data } = await run("accepter_interac", { p_id: sel.id, p_vers: vers, p_reponse: reponse }, { success: `${fmt(sel.montant)} déposés` }); if (data) setSel(null); }}>
            <div className="recap"><div><span>De</span><span>{sel.expediteur_nom}</span></div><div><span>Montant</span><span className="amount">{fmt(sel.montant)}</span></div></div>
            {sel.question && <div className="field"><label htmlFor="rep">{sel.question}</label><div className="input"><input id="rep" value={reponse} onChange={(e) => setReponse(e.target.value)} autoFocus /></div></div>}
            <div className="field"><label htmlFor="vers">Déposer dans</label><div className="input"><select id="vers" value={vers} onChange={(e) => setVers(e.target.value)}>{comptes.map((c) => <option key={c.id} value={c.id}>{c.nom} — {fmt(c.solde)}</option>)}</select></div></div>
            <button className="btn block" disabled={loading}>{loading ? "Dépôt…" : "Déposer"}</button>
          </form>
        )}
      </Modal>
    </section>
  );
}

function Envoyes({ envoyes }) {
  const { run } = useRpc();
  if (!envoyes.length) return <section className="card"><Empty icon="envoyer" title="Aucun virement envoyé">Vos virements Interac apparaîtront ici.</Empty></section>;
  return (
    <section className="card">
      <div className="list">
        {envoyes.map((t) => (
          <div key={t.id} className="list-item">
            <span className="pastille"><Icon name="envoyer" size={18} /></span>
            <span className="info"><strong>À {t.destinataire_nom}</strong><span className="xs muted">{t.destinataire_courriel} · {fmtDateTime(t.created_at)}</span></span>
            <span style={{ textAlign: "right", display: "grid", gap: 4, justifyItems: "end" }}>
              <span className="amount">{fmt(t.montant)}</span>
              <span className="row" style={{ gap: 6 }}>
                <span className={`chip ${STATUT[t.statut][1]}`}>{STATUT[t.statut][0]}</span>
                {t.statut === "en_attente" && <button className="btn ghost xs" onClick={() => { if (confirm(`Annuler le virement de ${fmt(t.montant)} à ${t.destinataire_nom} ?`)) run("annuler_interac", { p_id: t.id }, { success: "Virement annulé et remboursé" }); }}>Annuler</button>}
              </span>
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}

function Contacts({ contacts }) {
  const [edit, setEdit] = useState(null);
  const toast = useToast();
  const router = useRouter();
  const sb = supabaseBrowser();
  const save = async (e) => {
    e.preventDefault();
    const nom = edit.nom.trim(), courriel = edit.courriel.trim().toLowerCase();
    if (nom.length < 2 || !/^\S+@\S+\.\S+$/.test(courriel)) return toast("Nom et courriel valides requis", "err");
    const { data: { user } } = await sb.auth.getUser();
    const { error } = edit.id
      ? await sb.from("contacts").update({ nom, courriel }).eq("id", edit.id)
      : await sb.from("contacts").insert({ user_id: user.id, nom, courriel });
    if (error) return toast(/duplicate|unique/i.test(error.message) ? "Ce courriel est déjà dans vos contacts" : error.message, "err");
    toast(edit.id ? "Contact modifié" : "Contact ajouté");
    setEdit(null); router.refresh();
  };
  const del = async (c) => {
    if (!confirm(`Supprimer ${c.nom} de vos contacts ?`)) return;
    const { error } = await sb.from("contacts").delete().eq("id", c.id);
    if (error) return toast(error.message, "err");
    toast("Contact supprimé"); router.refresh();
  };
  return (
    <section className="card">
      <div className="card-head"><h2 className="h3">Mes contacts Interac</h2><button className="btn sm" onClick={() => setEdit({ nom: "", courriel: "" })}><Icon name="plus" size={16} />Ajouter</button></div>
      {!contacts.length ? <Empty icon="profil" title="Aucun contact">Ajoutez des destinataires pour envoyer plus vite.</Empty> : (
        <div className="list">{contacts.map((c) => (
          <div key={c.id} className="list-item">
            <span className="avatar" style={{ width: 38, height: 38, fontSize: 13 }}>{c.nom.split(" ").map((x) => x[0]).join("").slice(0, 2).toUpperCase()}</span>
            <span className="info"><strong>{c.nom}</strong><span className="xs muted">{c.courriel}</span></span>
            <button className="btn ghost xs" onClick={() => setEdit({ ...c })} aria-label={`Modifier ${c.nom}`}><Icon name="modifier" size={14} /></button>
            <button className="btn ghost xs" onClick={() => del(c)} aria-label={`Supprimer ${c.nom}`}><Icon name="poubelle" size={14} /></button>
          </div>
        ))}</div>
      )}
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? "Modifier le contact" : "Nouveau contact"}>
        {edit && (
          <form className="form" onSubmit={save}>
            <div className="field"><label htmlFor="cn">Nom</label><div className="input"><input id="cn" value={edit.nom} onChange={(e) => setEdit({ ...edit, nom: e.target.value })} autoFocus /></div></div>
            <div className="field"><label htmlFor="cc">Courriel</label><div className="input"><input id="cc" type="email" value={edit.courriel} onChange={(e) => setEdit({ ...edit, courriel: e.target.value })} /></div></div>
            <button className="btn block">Enregistrer</button>
          </form>
        )}
      </Modal>
    </section>
  );
}

const STATUT_D = { en_attente: ["En attente", "warn"], payee: ["Payée", "ok"], refusee: ["Refusée", "ko"], annulee: ["Annulée", ""] };

function Demandes({ comptes, contacts, demandes, uid }) {
  const [vers, setVers] = useState(comptes[0]?.id || "");
  const [contactId, setContactId] = useState(contacts[0]?.id || "nouveau");
  const [nom, setNom] = useState("");
  const [courriel, setCourriel] = useState("");
  const [montant, setMontant] = useState("");
  const [message, setMessage] = useState("");
  const [payer, setPayer] = useState(null);
  const [de, setDe] = useState(comptes[0]?.id || "");
  const { run, loading } = useRpc();

  const c = contacts.find((x) => x.id === contactId);
  const dest = c ? { nom: c.nom, courriel: c.courriel } : { nom: nom.trim(), courriel: courriel.trim().toLowerCase() };
  const m = parseMoney(montant);
  const erreur = !dest.nom || !/^\S+@\S+\.\S+$/.test(dest.courriel) ? "Indiquez le nom et un courriel valide." : m > 3000 ? "Maximum 3 000 $ par demande." : null;
  const recues = demandes.filter((d) => d.destinataire_id === uid);
  const envoyees = demandes.filter((d) => d.demandeur_id === uid);

  const demander = async (e) => {
    e.preventDefault();
    if (erreur || m <= 0) return;
    const { data } = await run("demander_argent", { p_vers: vers, p_courriel: dest.courriel, p_nom: dest.nom, p_montant: m, p_message: message || null },
      { success: (d) => d.polari ? `Demande de ${fmt(m)} envoyée à ${dest.nom}` : `Demande enregistrée — ${dest.nom} la verra en ouvrant un compte Polari avec ${dest.courriel}` });
    if (data) { setMontant(""); setMessage(""); setNom(""); setCourriel(""); }
  };

  return (
    <div className="grid-main">
      <div className="stack">
        {recues.some((d) => d.statut === "en_attente") && (
          <section className="card">
            <div className="card-head"><h2 className="h3">Demandes à payer</h2></div>
            <div className="list">{recues.filter((d) => d.statut === "en_attente").map((d) => (
              <div key={d.id} className="list-item">
                <span className="pastille brand"><Icon name="demande" size={18} /></span>
                <span className="info"><strong>{d.demandeur_nom} vous demande {fmt(d.montant)}</strong><span className="xs muted">{fmtDateTime(d.created_at)}{d.message ? ` · « ${d.message} »` : ""}</span></span>
                <span className="row" style={{ gap: 6 }}>
                  <button className="btn xs" onClick={() => setPayer(d)}>Payer</button>
                  <button className="btn ghost xs" onClick={() => { if (confirm(`Refuser la demande de ${d.demandeur_nom} ?`)) run("refuser_demande", { p_id: d.id }, { success: "Demande refusée" }); }}>Refuser</button>
                </span>
              </div>
            ))}</div>
          </section>
        )}
        <section className="card">
          <h2 className="h3" style={{ marginBottom: 12 }}>Demander de l’argent</h2>
          <form className="form" onSubmit={demander}>
            <div className="field"><label htmlFor="dc">À qui</label>
              <div className="input"><Icon name="profil" size={18} /><select id="dc" value={contactId} onChange={(e) => setContactId(e.target.value)}>
                {contacts.map((x) => <option key={x.id} value={x.id}>{x.nom} — {x.courriel}</option>)}
                <option value="nouveau">+ Nouvelle personne</option>
              </select></div></div>
            {!c && (
              <div className="form-row two">
                <div className="field"><label htmlFor="dn">Nom</label><div className="input"><input id="dn" value={nom} onChange={(e) => setNom(e.target.value)} placeholder="Julie Gagnon" /></div></div>
                <div className="field"><label htmlFor="de2">Courriel</label><div className="input"><input id="de2" type="email" value={courriel} onChange={(e) => setCourriel(e.target.value)} placeholder="julie@courriel.ca" /></div></div>
              </div>
            )}
            <div className="form-row two">
              <div className="field"><label htmlFor="dm">Montant</label><MoneyInput id="dm" value={montant} onChange={setMontant} /></div>
              <div className="field"><label htmlFor="dv">Déposer dans</label><div className="input"><select id="dv" value={vers} onChange={(e) => setVers(e.target.value)}>{comptes.map((x) => <option key={x.id} value={x.id}>{x.nom}</option>)}</select></div></div>
            </div>
            <div className="field"><label htmlFor="dmsg">Message</label><div className="input"><input id="dmsg" maxLength={140} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Ex. : Ta part du souper" /></div></div>
            {erreur && (m > 0 || nom || courriel) && <div className="alert"><Icon name="alerte" size={18} />{erreur}</div>}
            <button className="btn block" disabled={!!erreur || m <= 0 || loading}>{loading ? "Envoi…" : m > 0 ? `Demander ${fmt(m)}` : "Demander"}</button>
          </form>
        </section>
      </div>
      <section className="card" style={{ alignSelf: "start" }}>
        <div className="card-head"><h2 className="h3">Historique des demandes</h2></div>
        {![...envoyees, ...recues.filter((d) => d.statut !== "en_attente")].length ? <Empty icon="demande" title="Aucune demande">Demandez à un ami de vous rembourser en quelques secondes.</Empty> : (
          <div className="list">{[...envoyees, ...recues.filter((d) => d.statut !== "en_attente")].sort((a, b) => b.created_at.localeCompare(a.created_at)).map((d) => {
            const moi = d.demandeur_id === uid;
            return (
              <div key={d.id} className="list-item">
                <span className="info"><strong>{moi ? `À ${d.destinataire_nom}` : `De ${d.demandeur_nom}`}</strong><span className="xs muted">{fmtDateTime(d.created_at)}{d.message ? ` · « ${d.message} »` : ""}</span></span>
                <span style={{ display: "grid", gap: 4, justifyItems: "end" }}>
                  <span className="amount">{fmt(d.montant)}</span>
                  <span className="row" style={{ gap: 6 }}>
                    <span className={`chip ${STATUT_D[d.statut][1]}`}>{STATUT_D[d.statut][0]}</span>
                    {moi && d.statut === "en_attente" && <button className="btn ghost xs" onClick={() => run("annuler_demande", { p_id: d.id }, { success: "Demande annulée" })}>Annuler</button>}
                  </span>
                </span>
              </div>
            );
          })}</div>
        )}
      </section>

      <Modal open={!!payer} onClose={() => setPayer(null)} title="Payer la demande">
        {payer && (
          <form className="form" onSubmit={async (e) => { e.preventDefault(); const { data } = await run("payer_demande", { p_id: payer.id, p_de: de }, { success: `${fmt(payer.montant)} envoyés à ${payer.demandeur_nom}` }); if (data) setPayer(null); }}>
            <div className="recap"><div><span>À</span><span>{payer.demandeur_nom}</span></div>{payer.message && <div><span>Message</span><span>{payer.message}</span></div>}<div><span>Montant</span><span className="amount">{fmt(payer.montant)}</span></div></div>
            <div className="field"><label htmlFor="pd">Depuis</label><div className="input"><select id="pd" value={de} onChange={(e) => setDe(e.target.value)}>{comptes.map((x) => <option key={x.id} value={x.id}>{x.nom} — {fmt(x.solde)}</option>)}</select></div></div>
            <button className="btn block" disabled={loading}>{loading ? "Envoi…" : `Payer ${fmt(payer.montant)}`}</button>
          </form>
        )}
      </Modal>
    </div>
  );
}
