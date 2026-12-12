"use client";
import { useEffect, useState } from "react";
import Icon from "./Icon";

export default function InstallButton({ className = "btn" }) {
  const [evt, setEvt] = useState(null);
  const [etat, setEtat] = useState("");
  useEffect(() => {
    if (window.matchMedia("(display-mode: standalone)").matches) setEtat("installee");
    const h = (e) => { e.preventDefault(); setEvt(e); };
    window.addEventListener("beforeinstallprompt", h);
    window.addEventListener("appinstalled", () => setEtat("installee"));
    return () => window.removeEventListener("beforeinstallprompt", h);
  }, []);
  if (etat === "installee") return <span className="chip ok"><Icon name="check" size={13} />Application installée</span>;
  const ios = typeof navigator !== "undefined" && /iPhone|iPad/.test(navigator.userAgent);
  return (
    <button className={className} onClick={async () => {
      if (evt) { evt.prompt(); const r = await evt.userChoice; if (r.outcome === "accepted") setEtat("installee"); setEvt(null); }
      else setEtat("aide");
    }}>
      <Icon name="installer" size={18} />{etat === "aide" ? (ios ? "Partager → « Sur l’écran d’accueil »" : "Menu ⋮ → « Installer l’application »") : "Installer l’application"}
    </button>
  );
}
