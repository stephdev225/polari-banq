"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Icon from "@/components/Icon";
import { MoneyInput, parseMoney, useRpc } from "@/components/ui";
import { fmt } from "@/lib/format";

const OFFRES = [
  { type: "epargne", titre: "Épargne Objectif", icon: "bouclier", taux: "3,10 %", txt: "Mettez de l’argent de côté pour un projet. Intérêts versés chaque mois, retraits gratuits." },
  { type: "celi", titre: "CELI Épargne", icon: "stats", taux: "3,40 %", txt: "Vos intérêts sont libres d’impôt. Idéal pour l’épargne à long terme." },
  { type: "cheques", titre: "Compte chèques", icon: "payer", taux: "Sans frais", txt: "Un deuxième compte pour séparer vos dépenses : budget commun, voyage, entreprise…" },
];

export default function OuvrirForm({ comptes }) {
  const router = useRouter();
  const { run, loading } = useRpc();
  const [type, setType] = useState("epargne");
  const [nom, setNom] = useState("");
  const [depot, setDepot] = useState("");
  const [de, setDe] = useState(comptes[0]?.id || "");
  const montant = parseMoney(depot);

  const submit = async (e) => {
    e.preventDefault();
    const { data } = await run("ouvrir_compte", { p_type: type, p_nom: nom, p_depot: montant, p_de: montant > 0 ? de : null }, { success: "Votre nouveau compte est ouvert" });
    if (data?.id) router.push(`/comptes/${data.id}`);
  };

  return (
    <form className="grid-main" onSubmit={submit}>
      <div className="grid-3" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", alignContent: "start" }}>
        {OFFRES.map((o) => (
          <button type="button" key={o.type} onClick={() => setType(o.type)} className="card" aria-pressed={type === o.type}
            style={{ textAlign: "left", display: "grid", gap: 8, borderColor: type === o.type ? "var(--brand)" : undefined, boxShadow: type === o.type ? "0 0 0 2px var(--brand-soft)" : undefined }}>
            <div className="row between"><span className="pastille brand"><Icon name={o.icon} size={19} /></span><span className="chip ok">{o.taux}</span></div>
            <strong className="h3">{o.titre}</strong>
            <span className="small muted">{o.txt}</span>
          </button>
        ))}
      </div>
      <section className="card form">
        <div className="field"><label htmlFor="nom">Nom du compte (facultatif)</label><div className="input"><input id="nom" maxLength={40} placeholder="Ex. : Voyage à Abidjan" value={nom} onChange={(e) => setNom(e.target.value)} /></div></div>
        <div className="field"><label htmlFor="depot">Dépôt initial (facultatif)</label><MoneyInput id="depot" value={depot} onChange={setDepot} /></div>
        {montant > 0 && (
          <div className="field"><label htmlFor="de">Depuis</label>
            <div className="input"><select id="de" value={de} onChange={(e) => setDe(e.target.value)}>{comptes.map((c) => <option key={c.id} value={c.id}>{c.nom} ({c.numero}) — {fmt(c.solde)}</option>)}</select></div></div>
        )}
        <button className="btn block" disabled={loading}>{loading ? "Ouverture…" : "Ouvrir le compte"}</button>
        <p className="xs muted">En ouvrant ce compte, vous acceptez la convention de compte Polari Banq.</p>
      </section>
    </form>
  );
}
