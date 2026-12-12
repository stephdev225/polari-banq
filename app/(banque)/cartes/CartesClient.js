"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Icon from "@/components/Icon";
import { Modal, MoneyInput, Toggle, parseMoney, useRpc, useToast } from "@/components/ui";
import { BankCard, Gauge } from "@/components/bank";
import { supabaseBrowser } from "@/lib/supabase/client";
import { fmt } from "@/lib/format";

export default function CartesClient({ cartes, titulaire }) {
  return (
    <div className="grid-2">
      {cartes.map((c) => <Carte key={c.id} c={c} titulaire={titulaire} />)}
    </div>
  );
}

function Carte({ c, titulaire }) {
  const toast = useToast();
  const router = useRouter();
  const { run, loading } = useRpc();
  const [modal, setModal] = useState(null);
  const [limite, setLimite] = useState(String(c.limite_quotidienne).replace(".", ","));
  const [nip, setNip] = useState(""); const [nip2, setNip2] = useState("");
  const [busy, setBusy] = useState(null);
  const a = c.accounts;
  const credit = c.type === "credit";

  const maj = async (champ, valeur, msg) => {
    setBusy(champ);
    const { error } = await supabaseBrowser().from("cards").update({ [champ]: valeur }).eq("id", c.id);
    setBusy(null);
    if (error) return toast(error.message, "err");
    toast(msg);
    router.refresh();
  };

  return (
    <article className="stack" style={{ gap: 12 }}>
      <BankCard c={c} nomTitulaire={titulaire} />
      <section className="card stack" style={{ gap: 12 }}>
        {credit ? (
          <div className="stack" style={{ gap: 6 }}>
            <div className="row between small"><span className="muted">Solde dû</span><span className="strong">{fmt(Math.abs(Math.min(0, a.solde)))} / {fmt(a.limite_credit)}</span></div>
            <Gauge pct={(Math.abs(Math.min(0, a.solde)) / a.limite_credit) * 100} />
            <div className="row between small"><span className="muted">Crédit disponible : {fmt(Number(a.limite_credit) + Number(a.solde))}</span><Link href={`/virements?vers=${c.account_id}`} className="link">Payer ma carte</Link></div>
          </div>
        ) : (
          <div className="row between small"><span className="muted">Liée à : {a?.nom}</span><span className="strong">{fmt(a?.solde)}</span></div>
        )}

        <div className="list">
          <div className="list-item">
            <span className="pastille sm brand"><Icon name="flocon" size={16} /></span>
            <span className="info"><strong>{c.gelee ? "Carte gelée" : "Geler la carte"}</strong><span className="xs muted">{c.gelee ? "Aucun achat ni retrait n’est autorisé" : "Bloque temporairement tous les achats"}</span></span>
            <Toggle on={c.gelee} label="Geler la carte" disabled={busy === "gelee"} onChange={(v) => maj("gelee", v, v ? "Carte gelée" : "Carte réactivée")} />
          </div>
          <div className="list-item">
            <span className="pastille sm brand"><Icon name="carte" size={16} /></span>
            <span className="info"><strong>Paiement sans contact</strong><span className="xs muted">Tap pour payer</span></span>
            <Toggle on={c.sans_contact} label="Paiement sans contact" disabled={busy === "sans_contact"} onChange={(v) => maj("sans_contact", v, v ? "Sans contact activé" : "Sans contact désactivé")} />
          </div>
          <div className="list-item">
            <span className="pastille sm brand"><Icon name="globe" size={16} /></span>
            <span className="info"><strong>Achats en ligne</strong><span className="xs muted">Sites marchands et abonnements</span></span>
            <Toggle on={c.achats_en_ligne} label="Achats en ligne" disabled={busy === "achats_en_ligne"} onChange={(v) => maj("achats_en_ligne", v, v ? "Achats en ligne activés" : "Achats en ligne bloqués")} />
          </div>
          <div className="list-item">
            <span className="pastille sm brand"><Icon name="appareil" size={16} /></span>
            <span className="info"><strong>Utilisation à l’étranger</strong><span className="xs muted">Achats et retraits hors Canada</span></span>
            <Toggle on={c.retraits_etranger} label="Utilisation à l’étranger" disabled={busy === "retraits_etranger"} onChange={(v) => maj("retraits_etranger", v, v ? "Utilisation à l’étranger activée" : "Utilisation à l’étranger désactivée")} />
          </div>
        </div>

        <div className="row wrap" style={{ gap: 8 }}>
          <button className="btn ghost sm" onClick={() => setModal("limite")}><Icon name="payer" size={15} />Limite : {fmt(c.limite_quotidienne)}/jour</button>
          <button className="btn ghost sm" onClick={() => { setNip(""); setNip2(""); setModal("nip"); }}><Icon name="cadenas" size={15} />Changer le NIP</button>
          <button className="btn ghost sm danger" onClick={() => setModal("perdue")}><Icon name="alerte" size={15} />Carte perdue ou volée</button>
        </div>
      </section>

      <Modal open={modal === "limite"} onClose={() => setModal(null)} title="Limite quotidienne">
        <form className="form" onSubmit={async (e) => { e.preventDefault(); const v = parseMoney(limite); if (v < 100 || v > 10000) return toast("Entre 100 $ et 10 000 $", "err"); await maj("limite_quotidienne", v, `Limite fixée à ${fmt(v)} par jour`); setModal(null); }}>
          <p className="small muted">Montant maximal d’achats et de retraits par jour avec cette carte.</p>
          <MoneyInput value={limite} onChange={setLimite} autoFocus />
          <div className="row wrap" style={{ gap: 6 }}>{[500, 1000, 2500, 5000].map((v) => <button type="button" key={v} className="chip" onClick={() => setLimite(String(v))}>{fmt(v)}</button>)}</div>
          <button className="btn block">Enregistrer</button>
        </form>
      </Modal>

      <Modal open={modal === "nip"} onClose={() => setModal(null)} title="Changer le NIP">
        <form className="form" onSubmit={async (e) => {
          e.preventDefault();
          if (!/^\d{4}$/.test(nip)) return toast("Le NIP doit contenir 4 chiffres", "err");
          if (nip !== nip2) return toast("Les NIP ne correspondent pas", "err");
          const { data } = await run("changer_nip", { p_card: c.id, p_nip: nip }, { success: "NIP modifié" });
          if (data) setModal(null);
        }}>
          <div className="field"><label htmlFor="nip">Nouveau NIP (4 chiffres)</label><div className="input"><input id="nip" type="password" inputMode="numeric" maxLength={4} autoComplete="off" value={nip} onChange={(e) => setNip(e.target.value.replace(/\D/g, ""))} autoFocus /></div></div>
          <div className="field"><label htmlFor="nip2">Confirmer le NIP</label><div className="input"><input id="nip2" type="password" inputMode="numeric" maxLength={4} autoComplete="off" value={nip2} onChange={(e) => setNip2(e.target.value.replace(/\D/g, ""))} /></div></div>
          <p className="xs muted">Évitez 1234, 0000 ou votre date de naissance.</p>
          <button className="btn block" disabled={loading}>{loading ? "Enregistrement…" : "Enregistrer le NIP"}</button>
        </form>
      </Modal>

      <Modal open={modal === "perdue"} onClose={() => setModal(null)} title="Carte perdue ou volée">
        <div className="stack">
          <div className="alert warn"><Icon name="alerte" size={18} />La carte •••• {c.last4} sera désactivée immédiatement et une nouvelle carte avec un nouveau numéro sera émise.</div>
          <p className="small muted">Vous pourrez ensuite choisir un nouveau NIP. Les paiements préautorisés devront être mis à jour avec le nouveau numéro.</p>
          <button className="btn danger-btn block" disabled={loading} onClick={async () => { const { data } = await run("remplacer_carte", { p_card: c.id }, { success: (d) => `Nouvelle carte émise : •••• ${d.last4}` }); if (data) setModal(null); }}>
            {loading ? "Traitement…" : "Désactiver et remplacer la carte"}
          </button>
          <button className="btn ghost block" onClick={() => setModal(null)}>Annuler</button>
        </div>
      </Modal>
    </article>
  );
}
