"use client";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Icon from "@/components/Icon";
import { Modal, PasswordMeter, useToast } from "@/components/ui";
import { supabaseBrowser } from "@/lib/supabase/client";
import { fmtDateTime, motDePasseValide } from "@/lib/format";
import DeuxEtapes from "./DeuxEtapes";

const appareil = (ua = "") => {
  const os = /iPhone/.test(ua) ? "iPhone" : /iPad/.test(ua) ? "iPad" : /Android/.test(ua) ? "Android" : /Mac OS/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : /Linux/.test(ua) ? "Linux" : "Appareil";
  const nav = /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "";
  return [os, nav].filter(Boolean).join(" · ");
};

export default function SecuriteClient({ courriel, sessions, bienvenue, derniereConnexion, demo }) {
  const toast = useToast();
  const router = useRouter();
  const sb = supabaseBrowser();
  const [passkeys, setPasskeys] = useState(null);
  const [pkErreur, setPkErreur] = useState("");
  const [busy, setBusy] = useState(null);
  const [mdpModal, setMdpModal] = useState(false);
  const [m, setM] = useState({ actuel: "", nouveau: "", confirm: "" });
  const [renom, setRenom] = useState(null);

  const charger = useCallback(async () => {
    const { data, error } = await sb.auth.passkey.list();
    if (error) { setPkErreur(/disabled/i.test(error.message + (error.code || "")) ? "désactivé" : error.message); setPasskeys([]); }
    else { setPkErreur(""); setPasskeys(data || []); }
  }, [sb]);
  useEffect(() => { charger(); }, [charger]);

  const activerFaceId = async () => {
    if (!window.PublicKeyCredential) return toast("Ce navigateur ne prend pas en charge Face ID / les clés d’accès", "err");
    setBusy("pk");
    const { error } = await sb.auth.registerPasskey();
    setBusy(null);
    if (error) {
      const t = (error.message || "") + (error.code || "");
      if (/exists/i.test(t)) return toast("Cet appareil est déjà enregistré", "err");
      if (/abort|cancel|NotAllowed/i.test(t)) return toast("Enregistrement annulé", "err");
      if (/disabled/i.test(t)) return toast("Face ID n’est pas encore activé sur le serveur", "err");
      return toast("Impossible d’enregistrer Face ID : " + error.message, "err");
    }
    toast("Face ID activé sur cet appareil");
    charger();
  };
  const supprimerPk = async (p) => {
    if (!confirm(`Retirer « ${p.friendly_name || "cet appareil"} » ? Vous ne pourrez plus vous y connecter par Face ID.`)) return;
    const { error } = await sb.auth.passkey.delete({ passkeyId: p.id });
    if (error) return toast(error.message, "err");
    toast("Appareil retiré"); charger();
  };
  const renommerPk = async (e) => {
    e.preventDefault();
    const { error } = await sb.auth.passkey.update({ passkeyId: renom.id, friendlyName: renom.nom.slice(0, 60) });
    if (error) return toast(error.message, "err");
    toast("Appareil renommé"); setRenom(null); charger();
  };

  const changerMdp = async (e) => {
    e.preventDefault();
    if (!motDePasseValide(m.nouveau)) return toast("10 caractères minimum, avec majuscule, minuscule et chiffre", "err");
    if (m.nouveau !== m.confirm) return toast("Les mots de passe ne correspondent pas", "err");
    if (m.nouveau === m.actuel) return toast("Choisissez un mot de passe différent de l’actuel", "err");
    setBusy("mdp");
    const { error: e1 } = await sb.auth.signInWithPassword({ email: courriel, password: m.actuel });
    if (e1) { setBusy(null); return toast("Mot de passe actuel incorrect", "err"); }
    const { error } = await sb.auth.updateUser({ password: m.nouveau });
    setBusy(null);
    if (error) return toast(error.message, "err");
    toast("Mot de passe modifié");
    setMdpModal(false); setM({ actuel: "", nouveau: "", confirm: "" });
  };

  const deconnecter = async (scope) => {
    const msg = scope === "others" ? "Déconnecter tous les autres appareils ?" : "Vous déconnecter de tous les appareils, y compris celui-ci ?";
    if (!confirm(msg)) return;
    const { error } = await sb.auth.signOut({ scope });
    if (error) return toast(error.message, "err");
    if (scope === "global") { router.replace("/connexion"); router.refresh(); return; }
    toast("Les autres appareils ont été déconnectés"); router.refresh();
  };

  return (
    <div className="stack">
      {bienvenue && <div className="alert ok"><Icon name="check" size={18} />Bienvenue chez Polari Banq ! Activez Face ID pour vous connecter en un instant.</div>}
      <div className="grid-2">
        <section className="card stack" style={{ gap: 12 }}>
          <div className="row" style={{ gap: 12 }}>
            <span className="pastille brand" style={{ width: 46, height: 46 }}><Icon name="empreinte" size={22} /></span>
            <div style={{ flex: 1 }}><h2 className="h3">Face ID / empreinte digitale</h2><p className="small muted">Connexion sans mot de passe avec la biométrie de votre appareil.</p></div>
          </div>
          {pkErreur === "désactivé" && <div className="alert warn"><Icon name="alerte" size={18} />La connexion biométrique n’est pas encore activée sur le serveur.</div>}
          {passkeys === null ? <div className="skeleton" style={{ height: 48 }} /> : passkeys.length === 0 ? (
            <p className="small muted">Aucun appareil enregistré.</p>
          ) : (
            <div className="list">{passkeys.map((p) => (
              <div key={p.id} className="list-item">
                <span className="pastille sm"><Icon name="appareil" size={16} /></span>
                <span className="info"><strong>{p.friendly_name || "Clé d’accès"}</strong><span className="xs muted">Ajouté le {fmtDateTime(p.created_at)}{p.last_used_at ? ` · utilisé le ${fmtDateTime(p.last_used_at)}` : ""}</span></span>
                <button className="btn ghost xs" onClick={() => setRenom({ id: p.id, nom: p.friendly_name || "" })} aria-label="Renommer"><Icon name="modifier" size={14} /></button>
                <button className="btn ghost xs" onClick={() => supprimerPk(p)} aria-label="Retirer"><Icon name="poubelle" size={14} /></button>
              </div>
            ))}</div>
          )}
          <button className="btn block" onClick={activerFaceId} disabled={busy === "pk"}><Icon name="plus" size={17} />{busy === "pk" ? "En attente de l’appareil…" : "Activer Face ID sur cet appareil"}</button>
        </section>

        <section className="card stack" style={{ gap: 12 }}>
          <div className="row" style={{ gap: 12 }}>
            <span className="pastille brand" style={{ width: 46, height: 46 }}><Icon name="cadenas" size={22} /></span>
            <div style={{ flex: 1 }}><h2 className="h3">Mot de passe</h2><p className="small muted">Changez-le régulièrement et ne le réutilisez nulle part.</p></div>
          </div>
          <div className="recap">
            <div><span>Identifiant</span><span style={{ wordBreak: "break-all" }}>{courriel || "Compte démo"}</span></div>
            {derniereConnexion && <div><span>Dernière connexion</span><span>{fmtDateTime(derniereConnexion)}</span></div>}
          </div>
          {demo ? <div className="alert info"><Icon name="aide" size={18} />Le compte démo n’a pas de mot de passe.</div>
            : <button className="btn ghost block" onClick={() => setMdpModal(true)}><Icon name="modifier" size={16} />Changer le mot de passe</button>}
          <div className="alert info"><Icon name="horloge" size={18} />Déconnexion automatique après 10 minutes d’inactivité.</div>
        </section>
      </div>

      <DeuxEtapes demo={demo} />

      <section className="card">
        <div className="card-head wrap">
          <div><h2 className="h3">Appareils connectés</h2><p className="small muted">Sessions actives sur votre compte.</p></div>
          <div className="row wrap" style={{ gap: 6 }}>
            <button className="btn ghost sm" onClick={() => deconnecter("others")}>Déconnecter les autres appareils</button>
            <button className="btn ghost sm danger" onClick={() => deconnecter("global")}><Icon name="sortie" size={15} />Partout</button>
          </div>
        </div>
        <div className="list">{sessions.map((s, i) => (
          <div key={s.id} className="list-item">
            <span className="pastille sm"><Icon name="appareil" size={16} /></span>
            <span className="info"><strong>{appareil(s.user_agent)}{i === 0 && <span className="chip ok" style={{ marginLeft: 8 }}>Activité la plus récente</span>}</strong>
              <span className="xs muted">{s.ip ? `IP ${s.ip} · ` : ""}Connecté le {fmtDateTime(s.created_at)} · actif {fmtDateTime(s.updated_at || s.created_at)}</span></span>
          </div>
        ))}</div>
      </section>

      <Modal open={mdpModal} onClose={() => setMdpModal(false)} title="Changer le mot de passe">
        <form className="form" onSubmit={changerMdp}>
          <div className="field"><label htmlFor="a">Mot de passe actuel</label><div className="input"><input id="a" type="password" autoComplete="current-password" value={m.actuel} onChange={(e) => setM({ ...m, actuel: e.target.value })} autoFocus /></div></div>
          <div className="field"><label htmlFor="n">Nouveau mot de passe</label><div className="input"><input id="n" type="password" autoComplete="new-password" value={m.nouveau} onChange={(e) => setM({ ...m, nouveau: e.target.value })} /></div><PasswordMeter value={m.nouveau} /></div>
          <div className="field"><label htmlFor="c">Confirmer</label><div className="input"><input id="c" type="password" autoComplete="new-password" value={m.confirm} onChange={(e) => setM({ ...m, confirm: e.target.value })} /></div></div>
          <button className="btn block" disabled={busy === "mdp"}>{busy === "mdp" ? "Vérification…" : "Enregistrer"}</button>
        </form>
      </Modal>
      <Modal open={!!renom} onClose={() => setRenom(null)} title="Renommer l’appareil">
        {renom && <form className="form" onSubmit={renommerPk}>
          <div className="field"><label htmlFor="rn">Nom</label><div className="input"><input id="rn" value={renom.nom} maxLength={60} onChange={(e) => setRenom({ ...renom, nom: e.target.value })} autoFocus placeholder="iPhone de Stéphane" /></div></div>
          <button className="btn block">Enregistrer</button>
        </form>}
      </Modal>
    </div>
  );
}
