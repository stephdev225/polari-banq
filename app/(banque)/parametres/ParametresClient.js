"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Icon from "@/components/Icon";
import { MoneyInput, Toggle, parseMoney, useToast } from "@/components/ui";
import { useTheme } from "@/components/Shell";
import { supabaseBrowser } from "@/lib/supabase/client";
import { fmt } from "@/lib/format";

export default function ParametresClient({ profile }) {
  const toast = useToast();
  const router = useRouter();
  const [theme, setTheme] = useTheme();
  const [seuil, setSeuil] = useState(String(profile.seuil_alerte).replace(".", ","));

  const maj = async (champs, msg) => {
    const { error } = await supabaseBrowser().from("profiles").update(champs).eq("id", profile.id);
    if (error) return toast(error.message, "err");
    toast(msg); router.refresh();
  };

  const Ligne = ({ icon, titre, sous, children }) => (
    <div className="list-item">
      <span className="pastille sm brand"><Icon name={icon} size={16} /></span>
      <span className="info"><strong>{titre}</strong><span className="xs muted" style={{ whiteSpace: "normal" }}>{sous}</span></span>
      {children}
    </div>
  );

  return (
    <div className="grid-2">
      <section className="card">
        <h2 className="h3" style={{ marginBottom: 4 }}>Alertes</h2>
        <div className="list">
          <Ligne icon="alerte" titre="Alertes de transactions importantes" sous={`Notification pour toute sortie de ${fmt(profile.seuil_alerte)} ou plus`}>
            <Toggle on={profile.notif_achats} label="Alertes de transactions" onChange={(v) => maj({ notif_achats: v }, v ? "Alertes activées" : "Alertes désactivées")} />
          </Ligne>
          <Ligne icon="courriel" titre="Avis par courriel" sous="Relevés disponibles et activité du compte">
            <Toggle on={profile.notif_courriel} label="Avis par courriel" onChange={(v) => maj({ notif_courriel: v }, v ? "Avis par courriel activés" : "Avis par courriel désactivés")} />
          </Ligne>
        </div>
        <form className="form" style={{ marginTop: 10 }} onSubmit={(e) => { e.preventDefault(); const v = parseMoney(seuil); if (v < 1 || v > 10000) return toast("Entre 1 $ et 10 000 $", "err"); maj({ seuil_alerte: v }, `Seuil d’alerte : ${fmt(v)}`); }}>
          <div className="field"><label htmlFor="seuil">Seuil d’alerte</label>
            <div className="row" style={{ gap: 8 }}><div style={{ flex: 1 }}><MoneyInput id="seuil" value={seuil} onChange={setSeuil} /></div><button className="btn sm" style={{ height: 48 }}>Enregistrer</button></div></div>
        </form>
      </section>

      <section className="card">
        <h2 className="h3" style={{ marginBottom: 4 }}>Virement Interac</h2>
        <div className="list">
          <Ligne icon="recevoir" titre="Dépôt automatique" sous="Les virements envoyés à votre courriel sont déposés instantanément dans votre compte chèques, sans question de sécurité.">
            <Toggle on={profile.interac_depot_auto} label="Dépôt automatique Interac" onChange={(v) => maj({ interac_depot_auto: v }, v ? "Dépôt automatique activé" : "Dépôt automatique désactivé")} />
          </Ligne>
        </div>
        <h2 className="h3" style={{ margin: "16px 0 4px" }}>Affichage</h2>
        <div className="list">
          <Ligne icon="lune" titre="Mode sombre" sous="Réduit la fatigue visuelle le soir">
            <Toggle on={theme === "dark"} label="Mode sombre" onChange={(v) => setTheme(v ? "dark" : "light")} />
          </Ligne>
          <Ligne icon="globe" titre="Langue" sous="Français (Canada)"><span className="chip">FR</span></Ligne>
        </div>
      </section>

      <section className="card">
        <h2 className="h3" style={{ marginBottom: 4 }}>Raccourcis</h2>
        <div className="list">
          {[["/profil", "profil", "Modifier mon profil"], ["/securite", "empreinte", "Face ID et mot de passe"], ["/releves", "doc", "Relevés de compte"], ["/comptes/ouvrir", "plus", "Ouvrir un compte"]].map(([h, i, l]) => (
            <Link key={h} href={h} className="list-item"><span className="pastille sm"><Icon name={i} size={16} /></span><span className="info"><strong>{l}</strong></span><Icon name="chevron" size={16} className="muted" /></Link>
          ))}
        </div>
      </section>

      <section className="card stack" style={{ gap: 8 }}>
        <h2 className="h3">Nous joindre</h2>
        <p className="small muted">Service à la clientèle 7 jours sur 7, de 8 h à 22 h (HE).</p>
        <div className="recap"><div><span>Téléphone</span><span>1 800 555-0199</span></div><div><span>Courriel</span><span>aide@polaribanq.com</span></div><div><span>Fraude ou carte volée</span><span>24 h/24</span></div></div>
      </section>
    </div>
  );
}
