"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Icon from "@/components/Icon";
import { Logo } from "@/components/Shell";
import { PasswordMeter } from "@/components/ui";
import { supabaseBrowser } from "@/lib/supabase/client";
import { motDePasseValide } from "@/lib/format";

export default function Inscription() {
  const router = useRouter();
  const [f, setF] = useState({ prenom: "", nom: "", courriel: "", telephone: "", naissance: "", mdp: "", mdp2: "", cgu: false });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [envoye, setEnvoye] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });

  const age = (d) => { if (!d) return 0; const n = new Date(d), t = new Date(); return t.getFullYear() - n.getFullYear() - (t < new Date(t.getFullYear(), n.getMonth(), n.getDate()) ? 1 : 0); };

  const submit = async (e) => {
    e.preventDefault();
    setErr("");
    if (f.prenom.trim().length < 2 || f.nom.trim().length < 2) return setErr("Indiquez votre prénom et votre nom.");
    if (!/^\S+@\S+\.\S+$/.test(f.courriel)) return setErr("Adresse courriel invalide.");
    if (f.telephone && f.telephone.replace(/\D/g, "").length !== 10) return setErr("Numéro de téléphone : 10 chiffres.");
    if (age(f.naissance) < 18) return setErr("Vous devez avoir 18 ans ou plus pour ouvrir un compte.");
    if (!motDePasseValide(f.mdp)) return setErr("Mot de passe : 10 caractères minimum, avec une majuscule, une minuscule et un chiffre.");
    if (f.mdp !== f.mdp2) return setErr("Les mots de passe ne correspondent pas.");
    if (!f.cgu) return setErr("Acceptez les conditions d’utilisation pour continuer.");
    setBusy(true);
    const { data, error } = await supabaseBrowser().auth.signUp({
      email: f.courriel.trim().toLowerCase(),
      password: f.mdp,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/confirm`,
        data: { prenom: f.prenom.trim(), nom: f.nom.trim(), telephone: f.telephone.replace(/\D/g, ""), date_naissance: f.naissance },
      },
    });
    setBusy(false);
    if (error) return setErr(/registered|exists/i.test(error.message) ? "Un compte existe déjà avec ce courriel." : error.message);
    if (data.session) { router.replace("/securite?bienvenue=1"); router.refresh(); }
    else setEnvoye(true);
  };

  if (envoye) return (
    <div className="auth-card" style={{ textAlign: "center" }}>
      <span className="pastille brand" style={{ width: 60, height: 60, margin: "0 auto" }}><Icon name="courriel" size={28} /></span>
      <h1 className="h1">Vérifiez vos courriels</h1>
      <p className="muted">Nous avons envoyé un lien de confirmation à <strong style={{ color: "var(--text)" }}>{f.courriel}</strong>. Cliquez dessus pour activer votre compte.</p>
      <Link href="/connexion" className="btn ghost block">Retour à la connexion</Link>
    </div>
  );

  return (
    <div className="auth-card" style={{ maxWidth: 480 }}>
      <Logo href="/connexion" />
      <div>
        <h1 className="h1">Ouvrir un compte</h1>
        <p className="muted">Compte chèques, épargne et Visa Infinite inclus, sans frais mensuels.</p>
      </div>
      <form className="form" onSubmit={submit} noValidate>
        <div className="form-row two">
          <div className="field"><label htmlFor="prenom">Prénom</label><div className="input"><input id="prenom" autoComplete="given-name" value={f.prenom} onChange={set("prenom")} /></div></div>
          <div className="field"><label htmlFor="nom">Nom</label><div className="input"><input id="nom" autoComplete="family-name" value={f.nom} onChange={set("nom")} /></div></div>
        </div>
        <div className="field"><label htmlFor="courriel">Courriel</label><div className="input"><Icon name="courriel" size={18} /><input id="courriel" type="email" autoComplete="email" value={f.courriel} onChange={set("courriel")} /></div></div>
        <div className="form-row two">
          <div className="field"><label htmlFor="tel">Téléphone</label><div className="input"><input id="tel" type="tel" autoComplete="tel" placeholder="418 555-0142" value={f.telephone} onChange={set("telephone")} /></div></div>
          <div className="field"><label htmlFor="naissance">Date de naissance</label><div className="input"><input id="naissance" type="date" value={f.naissance} onChange={set("naissance")} /></div></div>
        </div>
        <div className="field"><label htmlFor="mdp">Mot de passe</label><div className="input"><Icon name="cadenas" size={18} /><input id="mdp" type="password" autoComplete="new-password" value={f.mdp} onChange={set("mdp")} /></div><PasswordMeter value={f.mdp} /></div>
        <div className="field"><label htmlFor="mdp2">Confirmer le mot de passe</label><div className="input"><Icon name="cadenas" size={18} /><input id="mdp2" type="password" autoComplete="new-password" value={f.mdp2} onChange={set("mdp2")} /></div></div>
        <label className="check"><input type="checkbox" checked={f.cgu} onChange={set("cgu")} /><span className="small">J’accepte les conditions d’utilisation et la politique de confidentialité de Polari Banq. Je comprends qu’il s’agit d’un projet de démonstration avec des fonds fictifs.</span></label>
        {err && <div className="alert" role="alert"><Icon name="alerte" size={18} />{err}</div>}
        <button className="btn block" type="submit" disabled={busy}>{busy ? "Création du compte…" : "Créer mon compte"}</button>
      </form>
      <p className="small muted" style={{ textAlign: "center" }}>Déjà client ? <Link href="/connexion" className="link">Se connecter</Link></p>
    </div>
  );
}
