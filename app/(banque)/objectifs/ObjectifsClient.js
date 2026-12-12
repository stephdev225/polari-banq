"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Icon from "@/components/Icon";
import { Gauge } from "@/components/bank";
import { Empty, Modal, MoneyInput, parseMoney, useRpc, useToast } from "@/components/ui";
import { supabaseBrowser } from "@/lib/supabase/client";
import { fmt, fmtDate } from "@/lib/format";

const ICONES = [["etoile", "Projet"], ["avion", "Voyage"], ["bouclier", "Urgence"], ["home", "Maison"], ["auto", "Auto"], ["ecole", "Études"], ["cadeau", "Cadeau"], ["coeur", "Santé"]];
const FREQ = { aucune: "Aucune", hebdo: "Chaque semaine", aux2sem: "Toutes les 2 semaines", mensuelle: "Chaque mois" };

const moisEntre = (d) => Math.max(1, Math.round((new Date(d + "T12:00:00") - new Date()) / (30.44 * 864e5)));

export default function ObjectifsClient({ objectifs, comptes }) {
  const [form, setForm] = useState(null);
  const [op, setOp] = useState(null); // { g, mode: 'ajout'|'retrait', montant, compte }
  const { run, loading } = useRpc();
  const toast = useToast();
  const router = useRouter();

  const total = objectifs.reduce((s, g) => s + Number(g.montant), 0);
  const cible = objectifs.reduce((s, g) => s + Number(g.cible), 0);
  const autoMois = objectifs.reduce((s, g) => s + (g.auto_frequence === "hebdo" ? g.auto_montant * 4.33 : g.auto_frequence === "aux2sem" ? g.auto_montant * 2.17 : g.auto_frequence === "mensuelle" ? Number(g.auto_montant) : 0), 0);

  const nouveau = () => setForm({ nom: "", icone: "etoile", cible: "", compte: comptes.find((c) => c.type !== "cheques")?.id || comptes[0]?.id, echeance: "", auto_frequence: "aucune", auto_montant: "", auto_source: comptes[0]?.id, depot: "", depot_de: comptes[0]?.id });
  const modifier = (g) => setForm({ id: g.id, nom: g.nom, icone: g.icone, cible: String(g.cible).replace(".", ","), compte: g.account_id, echeance: g.echeance || "", auto_frequence: g.auto_frequence, auto_montant: g.auto_montant > 0 ? String(g.auto_montant).replace(".", ",") : "", auto_source: g.auto_source || comptes[0]?.id });

  const enregistrer = async (e) => {
    e.preventDefault();
    const args = {
      p_nom: form.nom, p_icone: form.icone, p_cible: parseMoney(form.cible), p_echeance: form.echeance || null,
      p_auto_montant: parseMoney(form.auto_montant), p_auto_frequence: form.auto_frequence, p_auto_source: form.auto_frequence === "aucune" ? null : form.auto_source,
    };
    const { data } = form.id
      ? await run("modifier_objectif", { p_id: form.id, ...args }, { success: "Objectif modifié" })
      : await run("creer_objectif", { ...args, p_compte: form.compte, p_depot: parseMoney(form.depot), p_depot_de: form.depot_de }, { success: `Objectif « ${form.nom.trim()} » créé` });
    if (data) setForm(null);
  };

  const supprimer = async (g) => {
    if (!confirm(`Supprimer l’objectif « ${g.nom} » ? Les ${fmt(g.montant)} restent dans votre compte d’épargne.`)) return;
    const { error } = await supabaseBrowser().from("goals").delete().eq("id", g.id);
    if (error) return toast(error.message, "err");
    toast("Objectif supprimé — l’argent reste dans votre compte"); setForm(null); router.refresh();
  };

  const operer = async (e) => {
    e.preventDefault();
    const m = parseMoney(op.montant);
    const { data } = op.mode === "ajout"
      ? await run("contribuer_objectif", { p_id: op.g.id, p_de: op.compte, p_montant: m }, { success: `${fmt(m)} ajoutés à ${op.g.nom}` })
      : await run("retirer_objectif", { p_id: op.g.id, p_vers: op.compte, p_montant: m }, { success: `${fmt(m)} retirés de ${op.g.nom}` });
    if (data) setOp(null);
  };

  const fp = form ? parseMoney(form.cible) : 0;
  const suggestion = form?.echeance && fp > 0 ? (fp - (form.id ? Number(objectifs.find((g) => g.id === form.id)?.montant || 0) : parseMoney(form.depot))) / moisEntre(form.echeance) : 0;

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="hero">
        <div className="total-card">
          <span className="small" style={{ opacity: .8 }}>Épargné pour vos objectifs</span>
          <span className="big" style={{ fontSize: 34 }}>{fmt(total)}</span>
          <span className="small" style={{ opacity: .85 }}>sur {fmt(cible)} visés · {objectifs.length} objectif{objectifs.length > 1 ? "s" : ""}</span>
          <div className="stats">
            <div><span className="xs" style={{ opacity: .8 }}>Épargne auto / mois</span><div className="strong mono">≈ {fmt(autoMois)}</div></div>
            <div><span className="xs" style={{ opacity: .8 }}>Atteints</span><div className="strong mono">{objectifs.filter((g) => g.statut === "atteint").length}</div></div>
          </div>
        </div>
        <section className="card stack" style={{ gap: 10, alignContent: "center" }}>
          <h2 className="h3">Épargner sans y penser</h2>
          <p className="small muted">Programmez un montant chaque semaine ou chaque mois : il est viré automatiquement de votre compte chèques vers votre objectif.</p>
          <button className="btn" onClick={nouveau}><Icon name="plus" size={18} />Nouvel objectif</button>
        </section>
      </div>

      {!objectifs.length ? <section className="card"><Empty icon="cible" title="Aucun objectif">Créez un objectif pour un voyage, une mise de fonds ou un fonds d’urgence.</Empty></section> : (
        <div className="grid-3">
          {objectifs.map((g) => {
            const pct = (g.montant / g.cible) * 100;
            const reste = Math.max(0, g.cible - g.montant);
            return (
              <article key={g.id} className="card stack goal" style={{ gap: 12 }}>
                <div className="row" style={{ gap: 10 }}>
                  <span className="pastille brand"><Icon name={g.icone} size={19} /></span>
                  <span style={{ flex: 1, minWidth: 0 }}><strong className="strong">{g.nom}</strong><br />
                    <span className="xs muted">{comptes.find((c) => c.id === g.account_id)?.nom}{g.echeance ? ` · d’ici le ${fmtDate(g.echeance + "T12:00:00")}` : ""}</span></span>
                  <button className="icon-btn" style={{ width: 34, height: 34 }} onClick={() => modifier(g)} aria-label={`Modifier ${g.nom}`}><Icon name="modifier" size={15} /></button>
                </div>
                <div>
                  <div className="row between" style={{ alignItems: "baseline" }}><span className="h2 mono">{fmt(g.montant)}</span><span className="small muted">/ {fmt(g.cible)}</span></div>
                  <div style={{ marginTop: 8 }}><Gauge pct={pct} warn={false} /></div>
                  <div className="row between xs muted" style={{ marginTop: 6 }}>
                    <span>{g.statut === "atteint" ? <span className="brand strong">Objectif atteint</span> : `${Math.floor(pct)} % · reste ${fmt(reste)}`}</span>
                    {g.auto_frequence !== "aucune" && <span className="chip ok" title={`Prochain : ${g.prochaine ? fmtDate(g.prochaine + "T12:00:00") : "—"}`}><Icon name="horloge" size={12} />{fmt(g.auto_montant)} {g.auto_frequence === "mensuelle" ? "/ mois" : g.auto_frequence === "hebdo" ? "/ sem." : "/ 2 sem."}</span>}
                  </div>
                </div>
                <div className="row" style={{ gap: 8 }}>
                  <button className="btn sm" style={{ flex: 1 }} onClick={() => setOp({ g, mode: "ajout", montant: "", compte: comptes[0]?.id })}><Icon name="plus" size={15} />Ajouter</button>
                  <button className="btn ghost sm" style={{ flex: 1 }} disabled={g.montant <= 0} onClick={() => setOp({ g, mode: "retrait", montant: "", compte: comptes[0]?.id })}>Retirer</button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Modal open={!!op} onClose={() => setOp(null)} title={op ? `${op.mode === "ajout" ? "Ajouter à" : "Retirer de"} ${op.g.nom}` : ""}>
        {op && (
          <form className="form" onSubmit={operer}>
            <div className="field"><label htmlFor="om">Montant</label><MoneyInput id="om" value={op.montant} onChange={(v) => setOp({ ...op, montant: v })} autoFocus />
              {op.mode === "retrait" && <span className="hint">Disponible dans l’objectif : {fmt(op.g.montant)}</span>}</div>
            <div className="field"><label htmlFor="oc">{op.mode === "ajout" ? "Depuis" : "Vers"}</label>
              <div className="input"><select id="oc" value={op.compte} onChange={(e) => setOp({ ...op, compte: e.target.value })}>
                {comptes.map((c) => <option key={c.id} value={c.id}>{c.nom} — {fmt(c.solde)}</option>)}
              </select></div>
              {op.compte === op.g.account_id && <span className="hint">{op.mode === "ajout" ? "Réserve une partie du solde déjà présent dans ce compte." : "L’argent reste dans ce compte, il n’est simplement plus réservé."}</span>}
            </div>
            <button className="btn block" disabled={loading || parseMoney(op.montant) <= 0}>{loading ? "…" : op.mode === "ajout" ? `Ajouter ${fmt(parseMoney(op.montant))}` : `Retirer ${fmt(parseMoney(op.montant))}`}</button>
          </form>
        )}
      </Modal>

      <Modal open={!!form} onClose={() => setForm(null)} title={form?.id ? "Modifier l’objectif" : "Nouvel objectif"} wide>
        {form && (
          <form className="form" onSubmit={enregistrer}>
            <div className="field"><span className="label">Icône</span>
              <div className="row wrap" style={{ gap: 8 }}>{ICONES.map(([k, l]) => (
                <button type="button" key={k} className={`icon-choice ${form.icone === k ? "on" : ""}`} onClick={() => setForm({ ...form, icone: k })} aria-label={l} aria-pressed={form.icone === k}><Icon name={k} size={19} /></button>
              ))}</div></div>
            <div className="form-row two">
              <div className="field"><label htmlFor="gn">Nom</label><div className="input"><input id="gn" maxLength={40} value={form.nom} onChange={(e) => setForm({ ...form, nom: e.target.value })} placeholder="Ex. : Voyage au Japon" autoFocus /></div></div>
              <div className="field"><label htmlFor="gc">Montant visé</label><MoneyInput id="gc" value={form.cible} onChange={(v) => setForm({ ...form, cible: v })} /></div>
            </div>
            <div className="form-row two">
              {!form.id && <div className="field"><label htmlFor="gk">Compte de l’objectif</label><div className="input"><select id="gk" value={form.compte} onChange={(e) => setForm({ ...form, compte: e.target.value })}>{comptes.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}</select></div></div>}
              <div className="field"><label htmlFor="ge">Échéance (facultatif)</label><div className="input"><input id="ge" type="date" value={form.echeance} min={new Date(Date.now() + 864e5).toISOString().slice(0, 10)} onChange={(e) => setForm({ ...form, echeance: e.target.value })} /></div></div>
            </div>
            {suggestion > 0 && <div className="alert info"><Icon name="cible" size={18} />Pour y arriver à temps : environ <strong>&nbsp;{fmt(suggestion)} par mois</strong>.</div>}
            <div className="divider" style={{ margin: "2px 0" }} />
            <div className="form-row two">
              <div className="field"><label htmlFor="gf">Épargne automatique</label><div className="input"><select id="gf" value={form.auto_frequence} onChange={(e) => setForm({ ...form, auto_frequence: e.target.value })}>{Object.entries(FREQ).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div></div>
              {form.auto_frequence !== "aucune" && <div className="field"><label htmlFor="ga">Montant</label><MoneyInput id="ga" value={form.auto_montant} onChange={(v) => setForm({ ...form, auto_montant: v })} /></div>}
            </div>
            {form.auto_frequence !== "aucune" && <div className="field"><label htmlFor="gs">Prélevé de</label><div className="input"><select id="gs" value={form.auto_source} onChange={(e) => setForm({ ...form, auto_source: e.target.value })}>{comptes.map((c) => <option key={c.id} value={c.id}>{c.nom} — {fmt(c.solde)}</option>)}</select></div></div>}
            {!form.id && (
              <div className="form-row two">
                <div className="field"><label htmlFor="gd">Premier dépôt (facultatif)</label><MoneyInput id="gd" value={form.depot} onChange={(v) => setForm({ ...form, depot: v })} /></div>
                {parseMoney(form.depot) > 0 && <div className="field"><label htmlFor="gdd">Depuis</label><div className="input"><select id="gdd" value={form.depot_de} onChange={(e) => setForm({ ...form, depot_de: e.target.value })}>{comptes.map((c) => <option key={c.id} value={c.id}>{c.nom} — {fmt(c.solde)}</option>)}</select></div></div>}
              </div>
            )}
            <button className="btn block" disabled={loading}>{loading ? "…" : form.id ? "Enregistrer" : "Créer l’objectif"}</button>
            {form.id && <button type="button" className="btn ghost block danger" onClick={() => supprimer(objectifs.find((g) => g.id === form.id))}><Icon name="poubelle" size={16} />Supprimer l’objectif</button>}
          </form>
        )}
      </Modal>
    </div>
  );
}
