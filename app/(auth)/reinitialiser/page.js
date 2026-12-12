"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Icon from "@/components/Icon";
import { Logo } from "@/components/Shell";
import { PasswordMeter } from "@/components/ui";
import { supabaseBrowser } from "@/lib/supabase/client";
import { motDePasseValide } from "@/lib/format";

export default function Reinitialiser() {
  const router = useRouter();
  const [mdp, setMdp] = useState("");
  const [mdp2, setMdp2] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setErr("");
    if (!motDePasseValide(mdp)) return setErr("10 caractères minimum, avec une majuscule, une minuscule et un chiffre.");
    if (mdp !== mdp2) return setErr("Les mots de passe ne correspondent pas.");
    setBusy(true);
    const sb = supabaseBrowser();
    const { error } = await sb.auth.updateUser({ password: mdp });
    setBusy(false);
    if (error) return setErr(/session/i.test(error.message) ? "Le lien a expiré. Refaites une demande de réinitialisation." : error.message);
    await sb.auth.signOut();
    router.replace("/connexion?raison=mdp");
  };

  return (
    <div className="auth-card">
      <Logo href="/connexion" />
      <div><h1 className="h1">Nouveau mot de passe</h1><p className="muted">Choisissez un mot de passe que vous n’utilisez nulle part ailleurs.</p></div>
      <form className="form" onSubmit={submit} noValidate>
        <div className="field"><label htmlFor="mdp">Nouveau mot de passe</label><div className="input"><Icon name="cadenas" size={18} /><input id="mdp" type="password" autoComplete="new-password" value={mdp} onChange={(e) => setMdp(e.target.value)} /></div><PasswordMeter value={mdp} /></div>
        <div className="field"><label htmlFor="mdp2">Confirmer</label><div className="input"><Icon name="cadenas" size={18} /><input id="mdp2" type="password" autoComplete="new-password" value={mdp2} onChange={(e) => setMdp2(e.target.value)} /></div></div>
        {err && <div className="alert" role="alert">{err}</div>}
        <button className="btn block" disabled={busy}>{busy ? "Enregistrement…" : "Enregistrer le mot de passe"}</button>
      </form>
    </div>
  );
}
