"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Icon from "@/components/Icon";
import { Empty, Modal, MoneyInput, parseMoney, useRpc } from "@/components/ui";
import { fmt, fmtDateTime } from "@/lib/format";

const STATUT = { en_traitement: ["En traitement", "warn"], depose: ["Déposé", "ok"], rejete: ["Refusé", "ko"] };

function Photo({ cote, valeur, onChange }) {
  const ref = useRef(null);
  return (
    <button type="button" className={`cheque-photo ${valeur ? "on" : ""}`} onClick={() => ref.current?.click()} aria-label={`Photo du ${cote}`}>
      {valeur ? <img src={valeur} alt={`${cote} du chèque`} /> : (
        <span className="stack" style={{ gap: 6, justifyItems: "center" }}>
          <span className="pastille brand"><Icon name="camera" size={20} /></span>
          <strong className="small">{cote === "recto" ? "Recto" : "Verso"}</strong>
          <span className="xs muted">{cote === "recto" ? "Face avec le montant" : "Signé au dos : « Dépôt mobile Polari »"}</span>
        </span>
      )}
      <input ref={ref} type="file" accept="image/*" capture="environment" hidden onChange={(e) => {
        const f = e.target.files?.[0]; if (!f) return;
        if (f.size > 15e6) return alert("Image trop lourde (15 Mo max.)");
        const r = new FileReader(); r.onload = () => onChange(r.result); r.readAsDataURL(f);
      }} />
      {valeur && <span className="chip ok" style={{ position: "absolute", top: 8, right: 8 }}><Icon name="check" size={12} />{cote}</span>}
    </button>
  );
}

export default function DepotClient({ comptes, depots }) {
  const [vers, setVers] = useState(comptes[0]?.id || "");
  const [montant, setMontant] = useState("");
  const [emetteur, setEmetteur] = useState("");
  const [numero, setNumero] = useState("");
  const [recto, setRecto] = useState(null);
  const [verso, setVerso] = useState(null);
  const [confirm, setConfirm] = useState(false);
  const [fait, setFait] = useState(null);
  const { run, loading } = useRpc();
  const router = useRouter();

  const enCours = depots.filter((d) => d.statut === "en_traitement");
  // rafraîchit la page quand un chèque devient disponible
  useEffect(() => {
    if (!enCours.length) return;
    const prochain = Math.min(...enCours.map((d) => new Date(d.disponible_at).getTime()));
    const t = setTimeout(() => router.refresh(), Math.max(3000, prochain - Date.now() + 2000));
    return () => clearTimeout(t);
  }, [enCours, router]);

  const m = parseMoney(montant);
  const erreur = !recto || !verso ? "Ajoutez la photo du recto et du verso." : m < 1 ? "Indiquez le montant du chèque." : m > 5000 ? "Maximum 5 000 $ par chèque." : emetteur.trim().length < 2 ? "Indiquez qui a émis le chèque." : !/^\d{3,8}$/.test(numero.trim()) ? "Le numéro du chèque (en haut à droite) contient de 3 à 8 chiffres." : null;
  const compte = comptes.find((c) => c.id === vers);

  const deposer = async () => {
    const { data } = await run("deposer_cheque", { p_vers: vers, p_montant: m, p_emetteur: emetteur, p_numero: numero }, { success: "Chèque reçu, en traitement" });
    setConfirm(false);
    if (data) { setFait({ m, compte: compte?.nom, dispo: data.disponible_at }); setMontant(""); setEmetteur(""); setNumero(""); setRecto(null); setVerso(null); }
  };

  return (
    <div className="grid-main">
      <div className="stack">
        {fait ? (
          <section className="card stack" style={{ textAlign: "center", justifyItems: "center" }}>
            <span className="pastille brand" style={{ width: 56, height: 56, borderRadius: 18 }}><Icon name="check" size={28} /></span>
            <h2 className="h2">Chèque reçu</h2>
            <p className="muted">{fmt(fait.m)} seront déposés dans {fait.compte} vers {new Intl.DateTimeFormat("fr-CA", { hour: "2-digit", minute: "2-digit", timeZone: "America/Toronto" }).format(new Date(fait.dispo))}. Gardez le chèque papier 30 jours, puis détruisez-le.</p>
            <button className="btn ghost" onClick={() => setFait(null)}>Déposer un autre chèque</button>
          </section>
        ) : (
          <section className="card">
            <form className="form" onSubmit={(e) => { e.preventDefault(); if (!erreur) setConfirm(true); }}>
              <div className="form-row two">
                <Photo cote="recto" valeur={recto} onChange={setRecto} />
                <Photo cote="verso" valeur={verso} onChange={setVerso} />
              </div>
              <div className="form-row two">
                <div className="field"><label htmlFor="cm">Montant du chèque</label><MoneyInput id="cm" value={montant} onChange={setMontant} /></div>
                <div className="field"><label htmlFor="cv">Déposer dans</label><div className="input"><select id="cv" value={vers} onChange={(e) => setVers(e.target.value)}>{comptes.map((c) => <option key={c.id} value={c.id}>{c.nom} — {fmt(c.solde)}</option>)}</select></div></div>
              </div>
              <div className="form-row two">
                <div className="field"><label htmlFor="ce">Émis par</label><div className="input"><input id="ce" maxLength={60} value={emetteur} onChange={(e) => setEmetteur(e.target.value)} placeholder="Ex. : Revenu Québec" /></div></div>
                <div className="field"><label htmlFor="cn">Numéro du chèque</label><div className="input"><input id="cn" inputMode="numeric" maxLength={8} value={numero} onChange={(e) => setNumero(e.target.value.replace(/\D/g, ""))} placeholder="Ex. : 1042" /></div></div>
              </div>
              {erreur && (recto || verso || montant) && <div className="alert"><Icon name="alerte" size={18} />{erreur}</div>}
              <button className="btn block" disabled={!!erreur}>Continuer</button>
            </form>
          </section>
        )}

        <section className="card">
          <div className="card-head"><h2 className="h3">Dépôts récents</h2>{enCours.length > 0 && <span className="chip warn">{enCours.length} en traitement</span>}</div>
          {!depots.length ? <Empty icon="camera" title="Aucun dépôt mobile">Vos chèques déposés apparaîtront ici.</Empty> : (
            <div className="list">{depots.map((d) => (
              <div key={d.id} className="list-item">
                <span className="pastille"><Icon name="doc" size={18} /></span>
                <span className="info"><strong>{d.emetteur}</strong>
                  <span className="xs muted">Chèque no {d.numero} · {d.accounts?.nom} · {fmtDateTime(d.created_at)}{d.statut === "rejete" && d.motif ? ` · ${d.motif}` : ""}{d.statut === "en_traitement" ? ` · disponible vers ${new Intl.DateTimeFormat("fr-CA", { hour: "2-digit", minute: "2-digit", timeZone: "America/Toronto" }).format(new Date(d.disponible_at))}` : ""}</span></span>
                <span style={{ display: "grid", gap: 4, justifyItems: "end" }}>
                  <span className={`amount ${d.statut === "depose" ? "brand" : ""}`}>{fmt(d.montant)}</span>
                  <span className={`chip ${STATUT[d.statut][1]}`}>{STATUT[d.statut][0]}</span>
                </span>
              </div>
            ))}</div>
          )}
        </section>
      </div>

      <section className="card stack" style={{ gap: 10, alignContent: "start" }}>
        <h2 className="h3">Bon à savoir</h2>
        <div className="recap">
          <div><span>Maximum par chèque</span><span>5 000 $</span></div>
          <div><span>Maximum par jour</span><span>3 chèques · 10 000 $</span></div>
          <div><span>Délai de disponibilité</span><span>2 min (démo)</span></div>
        </div>
        <p className="small muted">Les photos restent sur votre appareil : seuls le montant, l’émetteur et le numéro sont transmis. Un même chèque ne peut être déposé qu’une fois.</p>
      </section>

      <Modal open={confirm} onClose={() => setConfirm(false)} title="Confirmer le dépôt">
        <div className="stack">
          <div className="row" style={{ gap: 8 }}>{[recto, verso].map((s, i) => s && <img key={i} src={s} alt="" style={{ flex: 1, minWidth: 0, height: 90, objectFit: "cover", borderRadius: 10 }} />)}</div>
          <div className="recap">
            <div><span>Émis par</span><span>{emetteur}</span></div>
            <div><span>Numéro</span><span>{numero}</span></div>
            <div><span>Dans</span><span>{compte?.nom}</span></div>
            <div><span>Montant</span><span className="amount">{fmt(m)}</span></div>
          </div>
          <button className="btn block" onClick={deposer} disabled={loading}>{loading ? "Envoi…" : `Déposer ${fmt(m)}`}</button>
          <button className="btn ghost block" onClick={() => setConfirm(false)}>Modifier</button>
        </div>
      </Modal>
    </div>
  );
}
