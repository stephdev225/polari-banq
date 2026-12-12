"use client";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Icon from "@/components/Icon";
import { Modal, useToast } from "@/components/ui";
import { supabaseBrowser } from "@/lib/supabase/client";
import { fmtDateTime } from "@/lib/format";

export default function DeuxEtapes({ demo }) {
  const sb = supabaseBrowser();
  const toast = useToast();
  const router = useRouter();
  const [facteurs, setFacteurs] = useState(null);
  const [enrol, setEnrol] = useState(null); // { id, qr, secret }
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);

  const charger = useCallback(async () => {
    const { data, error } = await sb.auth.mfa.listFactors();
    if (error) { setFacteurs([]); return; }
    // nettoie les inscriptions abandonnées
    for (const f of (data.all || []).filter((x) => x.factor_type === "totp" && x.status === "unverified")) await sb.auth.mfa.unenroll({ factorId: f.id });
    setFacteurs(data.totp?.filter((f) => f.status === "verified") || []);
  }, [sb]);
  useEffect(() => { if (!demo) charger(); else setFacteurs([]); }, [charger, demo]);

  const commencer = async () => {
    setBusy(true);
    const { data, error } = await sb.auth.mfa.enroll({ factorType: "totp", friendlyName: `Polari ${new Date().toLocaleDateString("fr-CA")}`, issuer: "Polari Banq" });
    setBusy(false);
    if (error) return toast(/disabled|not enabled/i.test(error.message) ? "La double authentification n’est pas activée sur le serveur" : error.message, "err");
    setCode(""); setEnrol({ id: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
  };
  const annuler = async () => { if (enrol) await sb.auth.mfa.unenroll({ factorId: enrol.id }); setEnrol(null); };
  const confirmer = async (e) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(code)) return toast("Entrez le code à 6 chiffres", "err");
    setBusy(true);
    const { error } = await sb.auth.mfa.challengeAndVerify({ factorId: enrol.id, code });
    setBusy(false);
    if (error) { setCode(""); return toast("Code incorrect. Attendez le prochain code et réessayez.", "err"); }
    toast("Double authentification activée");
    setEnrol(null); charger(); router.refresh();
  };
  const desactiver = async (f) => {
    if (!confirm("Désactiver la double authentification ? Votre compte sera protégé uniquement par votre mot de passe ou Face ID.")) return;
    const { error } = await sb.auth.mfa.unenroll({ factorId: f.id });
    if (error) return toast(/aal2|AAL2/i.test(error.message) ? "Reconnectez-vous avec votre code pour désactiver la double authentification" : error.message, "err");
    await sb.auth.refreshSession();
    toast("Double authentification désactivée"); charger(); router.refresh();
  };

  const actif = facteurs?.length > 0;
  return (
    <section className="card stack" style={{ gap: 12 }}>
      <div className="row" style={{ gap: 12 }}>
        <span className="pastille brand" style={{ width: 46, height: 46 }}><Icon name="code" size={22} /></span>
        <div style={{ flex: 1 }}><h2 className="h3">Double authentification</h2><p className="small muted">Un code à 6 chiffres est demandé à chaque connexion, en plus du mot de passe ou de Face ID.</p></div>
        {facteurs !== null && <span className={`chip ${actif ? "ok" : ""}`}>{actif ? "Activée" : "Désactivée"}</span>}
      </div>
      {demo ? <div className="alert info"><Icon name="aide" size={18} />Disponible avec un vrai compte (la démo n’a pas de mot de passe).</div>
        : facteurs === null ? <div className="skeleton" style={{ height: 48 }} />
        : actif ? (
          <div className="list">{facteurs.map((f) => (
            <div key={f.id} className="list-item">
              <span className="pastille sm"><Icon name="appareil" size={16} /></span>
              <span className="info"><strong>Application d’authentification</strong><span className="xs muted">Activée le {fmtDateTime(f.created_at)}</span></span>
              <button className="btn ghost xs danger" onClick={() => desactiver(f)}>Désactiver</button>
            </div>
          ))}</div>
        ) : <button className="btn block" onClick={commencer} disabled={busy}><Icon name="bouclier" size={17} />{busy ? "Préparation…" : "Activer la double authentification"}</button>}

      <Modal open={!!enrol} onClose={annuler} title="Activer la double authentification">
        {enrol && (
          <form className="form" onSubmit={confirmer}>
            <ol className="small muted" style={{ paddingLeft: 18, display: "grid", gap: 6 }}>
              <li>Installez Google Authenticator, Authy ou 1Password.</li>
              <li>Scannez ce code QR avec l’application.</li>
              <li>Entrez le code à 6 chiffres qui s’affiche.</li>
            </ol>
            <div style={{ display: "grid", placeItems: "center", padding: 12, background: "#fff", borderRadius: 14 }}>
              <img src={enrol.qr} alt="Code QR de la double authentification" width={180} height={180} />
            </div>
            <details><summary className="small strong" style={{ cursor: "pointer" }}>Impossible de scanner ? Entrez la clé à la main</summary>
              <code className="mono small" style={{ display: "block", marginTop: 8, wordBreak: "break-all", padding: 10, background: "var(--surface-2)", borderRadius: 10 }}>{enrol.secret}</code></details>
            <div className="field"><label htmlFor="c2">Code de vérification</label>
              <div className="input"><input id="c2" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} style={{ letterSpacing: ".4em", fontWeight: 700, fontSize: 18 }} autoFocus /></div></div>
            <button className="btn block" disabled={busy}>{busy ? "Vérification…" : "Activer"}</button>
          </form>
        )}
      </Modal>
    </section>
  );
}
