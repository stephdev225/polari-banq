"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Icon from "@/components/Icon";
import { Modal, useToast } from "@/components/ui";
import { supabaseBrowser } from "@/lib/supabase/client";
import { fmtDate, initiales, nomComplet } from "@/lib/format";

const PROVINCES = ["QC", "ON", "NB", "NS", "PE", "NL", "MB", "SK", "AB", "BC", "YT", "NT", "NU"];

export default function ProfilForm({ profile, courriel, courrielEnAttente, membreDepuis }) {
  const toast = useToast();
  const router = useRouter();
  const [f, setF] = useState({
    prenom: profile?.prenom || "", nom: profile?.nom || "", telephone: profile?.telephone || "",
    date_naissance: profile?.date_naissance || "", adresse: profile?.adresse || "", ville: profile?.ville || "",
    province: profile?.province || "QC", code_postal: profile?.code_postal || "",
  });
  const [busy, setBusy] = useState(false);
  const [mailModal, setMailModal] = useState(false);
  const [nouveau, setNouveau] = useState("");
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const modifie = Object.keys(f).some((k) => (f[k] || "") !== (profile?.[k] || (k === "province" ? "QC" : "")));

  const save = async (e) => {
    e.preventDefault();
    if (f.prenom.trim().length < 2 || f.nom.trim().length < 2) return toast("Prénom et nom requis", "err");
    const tel = f.telephone.replace(/\D/g, "");
    if (tel && tel.length !== 10) return toast("Téléphone : 10 chiffres", "err");
    const cp = f.code_postal.toUpperCase().replace(/\s/g, "");
    if (cp && !/^[ABCEGHJ-NPRSTVXY]\d[ABCEGHJ-NPRSTV-Z]\d[ABCEGHJ-NPRSTV-Z]\d$/.test(cp)) return toast("Code postal canadien invalide (ex. G1R 2K4)", "err");
    setBusy(true);
    const { error } = await supabaseBrowser().from("profiles").update({
      prenom: f.prenom.trim(), nom: f.nom.trim(), telephone: tel || null, date_naissance: f.date_naissance || null,
      adresse: f.adresse.trim() || null, ville: f.ville.trim() || null, province: f.province, code_postal: cp ? `${cp.slice(0, 3)} ${cp.slice(3)}` : null,
    }).eq("id", profile.id);
    setBusy(false);
    if (error) return toast(error.message, "err");
    toast("Profil mis à jour");
    router.refresh();
  };

  const changerCourriel = async (e) => {
    e.preventDefault();
    const m = nouveau.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(m)) return toast("Adresse courriel invalide", "err");
    if (m === courriel) return toast("C’est déjà votre adresse", "err");
    setBusy(true);
    const { error } = await supabaseBrowser().auth.updateUser({ email: m }, { emailRedirectTo: `${window.location.origin}/auth/confirm?next=/profil` });
    setBusy(false);
    if (error) return toast(/registered|exists/i.test(error.message) ? "Cette adresse est déjà utilisée" : error.message, "err");
    toast("Un lien de confirmation a été envoyé à la nouvelle adresse");
    setMailModal(false); router.refresh();
  };

  return (
    <div className="grid-main">
      <form className="card form" onSubmit={save}>
        <h2 className="h3">Renseignements personnels</h2>
        <div className="form-row two">
          <div className="field"><label htmlFor="prenom">Prénom</label><div className="input"><input id="prenom" autoComplete="given-name" value={f.prenom} onChange={set("prenom")} /></div></div>
          <div className="field"><label htmlFor="nom">Nom</label><div className="input"><input id="nom" autoComplete="family-name" value={f.nom} onChange={set("nom")} /></div></div>
        </div>
        <div className="form-row two">
          <div className="field"><label htmlFor="tel">Téléphone</label><div className="input"><Icon name="appareil" size={17} /><input id="tel" type="tel" autoComplete="tel" value={f.telephone} onChange={set("telephone")} placeholder="418 555-0142" /></div></div>
          <div className="field"><label htmlFor="dn">Date de naissance</label><div className="input"><input id="dn" type="date" value={f.date_naissance} onChange={set("date_naissance")} /></div></div>
        </div>
        <h2 className="h3" style={{ marginTop: 6 }}>Adresse postale</h2>
        <div className="field"><label htmlFor="adr">Adresse</label><div className="input"><Icon name="home" size={17} /><input id="adr" autoComplete="street-address" value={f.adresse} onChange={set("adresse")} placeholder="649, Grande Allée Est, app. 3" /></div></div>
        <div className="form-row three">
          <div className="field"><label htmlFor="ville">Ville</label><div className="input"><input id="ville" autoComplete="address-level2" value={f.ville} onChange={set("ville")} /></div></div>
          <div className="field"><label htmlFor="prov">Province</label><div className="input"><select id="prov" value={f.province} onChange={set("province")}>{PROVINCES.map((p) => <option key={p}>{p}</option>)}</select></div></div>
          <div className="field"><label htmlFor="cp">Code postal</label><div className="input"><input id="cp" autoComplete="postal-code" maxLength={7} value={f.code_postal} onChange={set("code_postal")} placeholder="G1R 2K4" /></div></div>
        </div>
        <div className="row end"><button className="btn" disabled={busy || !modifie}>{busy ? "Enregistrement…" : "Enregistrer les modifications"}</button></div>
      </form>

      <div className="stack">
        <section className="card stack" style={{ gap: 10, justifyItems: "center", textAlign: "center" }}>
          <span className="avatar" style={{ width: 72, height: 72, fontSize: 24 }}>{initiales(profile)}</span>
          <div><h2 className="h2">{nomComplet(profile)}</h2><p className="small muted">Client depuis le {fmtDate(membreDepuis)}</p></div>
        </section>
        <section className="card">
          <h2 className="h3" style={{ marginBottom: 8 }}>Adresse courriel</h2>
          <p className="strong" style={{ wordBreak: "break-all" }}>{courriel}</p>
          {courrielEnAttente && <p className="small warning" style={{ marginTop: 6 }}>En attente de confirmation : {courrielEnAttente}</p>}
          <p className="xs muted" style={{ margin: "6px 0 12px" }}>Sert à la connexion, aux avis et aux virements Interac reçus.</p>
          <button className="btn ghost sm" onClick={() => { setNouveau(""); setMailModal(true); }}><Icon name="modifier" size={15} />Changer de courriel</button>
        </section>
      </div>

      <Modal open={mailModal} onClose={() => setMailModal(false)} title="Changer d’adresse courriel">
        <form className="form" onSubmit={changerCourriel}>
          <p className="small muted">Nous enverrons un lien de confirmation à la nouvelle adresse. Le changement prend effet après le clic.</p>
          <div className="field"><label htmlFor="nm">Nouvelle adresse</label><div className="input"><Icon name="courriel" size={17} /><input id="nm" type="email" value={nouveau} onChange={(e) => setNouveau(e.target.value)} autoFocus /></div></div>
          <button className="btn block" disabled={busy}>{busy ? "Envoi…" : "Envoyer le lien de confirmation"}</button>
        </form>
      </Modal>
    </div>
  );
}
