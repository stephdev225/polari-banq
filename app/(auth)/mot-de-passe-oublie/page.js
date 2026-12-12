"use client";
import { useState } from "react";
import Link from "next/link";
import Icon from "@/components/Icon";
import { Logo } from "@/components/Shell";
import { supabaseBrowser } from "@/lib/supabase/client";

export default function MotDePasseOublie() {
  const [courriel, setCourriel] = useState("");
  const [etat, setEtat] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(courriel)) return setEtat({ err: "Adresse courriel invalide." });
    setBusy(true);
    const { error } = await supabaseBrowser().auth.resetPasswordForEmail(courriel.trim().toLowerCase(), {
      redirectTo: `${window.location.origin}/auth/confirm?next=/reinitialiser`,
    });
    setBusy(false);
    if (error && /rate|limit/i.test(error.message)) return setEtat({ err: "Trop de demandes. Réessayez dans quelques minutes." });
    setEtat({ ok: true });
  };

  return (
    <div className="auth-card">
      <Logo href="/connexion" />
      <Link href="/connexion" className="back" style={{ justifySelf: "start", marginBottom: 0 }}><Icon name="retour" size={17} />Retour</Link>
      <div>
        <h1 className="h1">Mot de passe oublié</h1>
        <p className="muted">Entrez votre courriel : nous vous enverrons un lien sécurisé pour choisir un nouveau mot de passe.</p>
      </div>
      {etat?.ok ? (
        <div className="alert ok"><Icon name="check" size={18} />Si un compte existe pour {courriel}, un lien vient d’être envoyé. Il expire dans 1 heure.</div>
      ) : (
        <form className="form" onSubmit={submit} noValidate>
          <div className="field"><label htmlFor="courriel">Courriel</label><div className="input"><Icon name="courriel" size={18} /><input id="courriel" type="email" autoComplete="email" value={courriel} onChange={(e) => setCourriel(e.target.value)} /></div></div>
          {etat?.err && <div className="alert" role="alert">{etat.err}</div>}
          <button className="btn block" disabled={busy}>{busy ? "Envoi…" : "Envoyer le lien"}</button>
        </form>
      )}
    </div>
  );
}
