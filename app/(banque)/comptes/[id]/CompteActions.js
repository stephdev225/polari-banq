"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Icon from "@/components/Icon";
import { Modal, useToast } from "@/components/ui";
import { supabaseBrowser } from "@/lib/supabase/client";
import { fmtDate } from "@/lib/format";

export default function CompteActions({ compte, lignes }) {
  const [open, setOpen] = useState(false);
  const [nom, setNom] = useState(compte.nom);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const router = useRouter();

  const renommer = async (e) => {
    e.preventDefault();
    if (nom.trim().length < 2) return toast("Nom trop court", "err");
    setBusy(true);
    const { error } = await supabaseBrowser().from("accounts").update({ nom: nom.trim().slice(0, 40) }).eq("id", compte.id);
    setBusy(false);
    if (error) return toast(error.message, "err");
    toast("Compte renommé");
    setOpen(false);
    router.refresh();
  };

  const exporter = () => {
    const rows = [["Date", "Description", "Catégorie", "Montant", "Solde", "Référence"],
      ...lignes.map((t) => [fmtDate(t.created_at, { year: "numeric", month: "2-digit", day: "2-digit" }), t.description, t.categorie,
        String(t.montant).replace(".", ","), String(t.solde_apres).replace(".", ","), t.reference])];
    const csv = "﻿" + rows.map((r) => r.map((c) => `"${String(c ?? "").replace(/"/g, '""')}"`).join(";")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url; a.download = `polari-${compte.numero}-transactions.csv`; a.click();
    URL.revokeObjectURL(url);
    toast(`${lignes.length} transactions exportées`);
  };

  return (
    <div className="row no-print" style={{ gap: 6 }}>
      <button className="btn ghost xs" onClick={() => setOpen(true)}><Icon name="modifier" size={14} />Renommer</button>
      <button className="btn ghost xs" onClick={exporter} disabled={!lignes.length}><Icon name="telecharger" size={14} />CSV</button>
      <button className="btn ghost xs" onClick={() => window.print()}><Icon name="imprimer" size={14} />Imprimer</button>
      <Modal open={open} onClose={() => setOpen(false)} title="Renommer le compte">
        <form className="form" onSubmit={renommer}>
          <div className="field"><label htmlFor="nom">Nom du compte</label><div className="input"><input id="nom" value={nom} maxLength={40} onChange={(e) => setNom(e.target.value)} autoFocus /></div></div>
          <button className="btn block" disabled={busy}>{busy ? "Enregistrement…" : "Enregistrer"}</button>
        </form>
      </Modal>
    </div>
  );
}
