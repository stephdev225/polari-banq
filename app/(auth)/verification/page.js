"use client";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Icon from "@/components/Icon";
import { Logo } from "@/components/Shell";
import { supabaseBrowser } from "@/lib/supabase/client";

function Form() {
  const router = useRouter();
  const sp = useSearchParams();
  const suite = (sp.get("suite") || "/").startsWith("/") ? sp.get("suite") || "/" : "/";
  const [facteur, setFacteur] = useState(null);
  const [code, setCode] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const sb = supabaseBrowser();

  useEffect(() => {
    sb.auth.mfa.listFactors().then(({ data }) => {
      const f = data?.totp?.find((x) => x.status === "verified");
      if (!f) { router.replace(suite); return; }
      setFacteur(f);
    });
  }, [sb, router, suite]);

  const verifier = async (e) => {
    e.preventDefault();
    setErr("");
    if (!/^\d{6}$/.test(code)) return setErr("Entrez les 6 chiffres affichés dans votre application d’authentification.");
    setBusy(true);
    const { error } = await sb.auth.mfa.challengeAndVerify({ factorId: facteur.id, code });
    setBusy(false);
    if (error) { setCode(""); return setErr("Code incorrect ou expiré. Réessayez avec le nouveau code."); }
    router.replace(suite); router.refresh();
  };

  const annuler = async () => { await sb.auth.signOut(); router.replace("/connexion"); router.refresh(); };

  return (
    <div className="auth-card">
      <Logo href="/connexion" />
      <span className="pastille brand" style={{ width: 52, height: 52, borderRadius: 16 }}><Icon name="code" size={24} /></span>
      <div>
        <h1 className="h1">Vérification en deux étapes</h1>
        <p className="muted">Ouvrez Google Authenticator, Authy ou 1Password et entrez le code à 6 chiffres{facteur?.friendly_name ? ` pour « ${facteur.friendly_name} »` : ""}.</p>
      </div>
      <form className="form" onSubmit={verifier}>
        <div className="field">
          <label htmlFor="code">Code de vérification</label>
          <div className="input"><input id="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} style={{ letterSpacing: ".5em", fontSize: 22, fontWeight: 700, textAlign: "center" }} placeholder="••••••" /></div>
        </div>
        {err && <div className="alert" role="alert"><Icon name="alerte" size={18} />{err}</div>}
        <button className="btn block" disabled={busy || !facteur}>{busy ? "Vérification…" : "Vérifier"}</button>
      </form>
      <button className="btn ghost block" onClick={annuler}>Annuler et me déconnecter</button>
    </div>
  );
}
export default function Verification() { return <Suspense><Form /></Suspense>; }
