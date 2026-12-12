"use client";
import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import Icon from "@/components/Icon";
import { Logo } from "@/components/Shell";
import { supabaseBrowser } from "@/lib/supabase/client";

const RAISONS = {
  inactivite: { type: "info", txt: "Vous avez été déconnecté après 10 minutes d’inactivité." },
  lien: { type: "err", txt: "Ce lien est invalide ou a expiré. Recommencez." },
  mdp: { type: "ok", txt: "Mot de passe modifié. Connectez-vous avec le nouveau." },
  inscription: { type: "ok", txt: "Compte créé ! Confirmez votre courriel si demandé, puis connectez-vous." },
};

function Form() {
  const router = useRouter();
  const sp = useSearchParams();
  const suite = sp.get("suite") || "/";
  const raison = RAISONS[sp.get("raison")];
  const [courriel, setCourriel] = useState("");
  const [mdp, setMdp] = useState("");
  const [voir, setVoir] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(null);

  const go = async () => {
    const cible = suite.startsWith("/") ? suite : "/";
    const { data } = await supabaseBrowser().auth.mfa.getAuthenticatorAssuranceLevel();
    if (data?.nextLevel === "aal2" && data?.currentLevel !== "aal2") router.replace(`/verification?suite=${encodeURIComponent(cible)}`);
    else router.replace(cible);
    router.refresh();
  };

  const submit = async (e) => {
    e.preventDefault();
    setErr("");
    if (!/^\S+@\S+\.\S+$/.test(courriel)) return setErr("Entrez une adresse courriel valide.");
    if (!mdp) return setErr("Entrez votre mot de passe.");
    setBusy("mdp");
    const { error } = await supabaseBrowser().auth.signInWithPassword({ email: courriel.trim(), password: mdp });
    setBusy(null);
    if (error) {
      if (/confirm/i.test(error.message)) return setErr("Confirmez d’abord votre adresse courriel (vérifiez votre boîte de réception).");
      return setErr("Courriel ou mot de passe incorrect.");
    }
    go();
  };

  const faceId = async () => {
    setErr("");
    if (!window.PublicKeyCredential) return setErr("Cet appareil ou ce navigateur ne prend pas en charge Face ID / les clés d’accès.");
    setBusy("passkey");
    const { error } = await supabaseBrowser().auth.signInWithPasskey();
    setBusy(null);
    if (error) {
      const m = error.message || "";
      if (/abort|cancel|NotAllowed/i.test(m + (error.code || ""))) return setErr("Authentification annulée.");
      if (/not_found|not registered/i.test(m + (error.code || ""))) return setErr("Aucun Face ID n’est enregistré pour ce compte sur cet appareil. Connectez-vous avec votre mot de passe, puis activez-le dans Sécurité.");
      if (/disabled/i.test(m + (error.code || ""))) return setErr("La connexion par Face ID n’est pas encore activée sur le serveur.");
      return setErr("Face ID n’a pas pu vous identifier. Réessayez ou utilisez votre mot de passe.");
    }
    go();
  };

  return (
    <div className="auth-card">
      <Logo href="/bienvenue" />
      <div>
        <h1 className="h1">Connexion</h1>
        <p className="muted">Accédez à vos comptes en toute sécurité.</p>
      </div>
      {raison && <div className={`alert ${raison.type === "err" ? "" : raison.type}`}>{raison.txt}</div>}

      <button className="btn block" type="button" onClick={faceId} disabled={!!busy}>
        <Icon name="empreinte" size={20} />{busy === "passkey" ? "Vérification…" : "Se connecter avec Face ID"}
      </button>
      <div className="or">ou avec votre mot de passe</div>

      <form className="form" onSubmit={submit} noValidate>
        <div className="field">
          <label htmlFor="courriel">Courriel</label>
          <div className="input"><Icon name="courriel" size={18} />
            <input id="courriel" type="email" autoComplete="username webauthn" value={courriel} onChange={(e) => setCourriel(e.target.value)} placeholder="vous@courriel.ca" /></div>
        </div>
        <div className="field">
          <div className="row between"><label htmlFor="mdp" className="label">Mot de passe</label><Link href="/mot-de-passe-oublie" className="link">Oublié ?</Link></div>
          <div className="input"><Icon name="cadenas" size={18} />
            <input id="mdp" type={voir ? "text" : "password"} autoComplete="current-password" value={mdp} onChange={(e) => setMdp(e.target.value)} />
            <button type="button" onClick={() => setVoir(!voir)} aria-label={voir ? "Masquer le mot de passe" : "Afficher le mot de passe"}><Icon name="oeil" size={18} /></button>
          </div>
        </div>
        {err && <div className="alert" role="alert"><Icon name="alerte" size={18} />{err}</div>}
        <button className="btn ghost block" type="submit" disabled={!!busy}>{busy === "mdp" ? "Connexion…" : "Se connecter"}</button>
      </form>
      <Link href={`/demo?suite=${encodeURIComponent(suite)}`} className="demo-cta">
        <span className="pastille sm brand"><Icon name="eclair" size={16} /></span>
        <span style={{ flex: 1 }}><strong>Essayer la démo</strong><br /><span className="xs muted">Sans inscription · compte fictif prêt en 2 secondes</span></span>
        <Icon name="chevron" size={17} className="muted" />
      </Link>
      <p className="small muted" style={{ textAlign: "center" }}>Nouveau client ? <Link href="/inscription" className="link">Ouvrir un compte en 2 minutes</Link></p>
    </div>
  );
}

export default function Connexion() {
  return <Suspense><Form /></Suspense>;
}
