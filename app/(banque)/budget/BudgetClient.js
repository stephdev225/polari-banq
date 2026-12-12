"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Icon from "@/components/Icon";
import { Gauge } from "@/components/bank";
import { Empty, Modal, MoneyInput, parseMoney, useToast } from "@/components/ui";
import { supabaseBrowser } from "@/lib/supabase/client";
import { fmt, fmtDate, iconCategorie } from "@/lib/format";

const CATEGORIES = ["Épicerie", "Restaurants", "Transport", "Abonnements", "Magasinage", "Santé", "Factures", "Logement", "Loisirs", "Retraits", "Virements", "Autre"];
const COULEURS = ["#059669", "#34d399", "#0ea5e9", "#f59e0b", "#8b5cf6", "#ef4444", "#14b8a6", "#64748b", "#ec4899", "#84cc16"];

export default function BudgetClient({ budgets, ceMois, moisPasse, recentes }) {
  const [edit, setEdit] = useState(null);
  const [ouvert, setOuvert] = useState(null);
  const toast = useToast();
  const router = useRouter();
  const sb = supabaseBrowser();

  const lignes = useMemo(() => {
    const cats = new Set([...budgets.map((b) => b.categorie), ...Object.keys(ceMois)]);
    return [...cats].map((c) => {
      const b = budgets.find((x) => x.categorie === c);
      return { categorie: c, budget: b, depense: ceMois[c] || 0, passe: moisPasse[c] || 0 };
    }).sort((a, b) => (b.budget ? 1 : 0) - (a.budget ? 1 : 0) || b.depense - a.depense);
  }, [budgets, ceMois, moisPasse]);

  const totalDepense = Object.values(ceMois).reduce((s, v) => s + v, 0);
  const totalBudget = budgets.reduce((s, b) => s + Number(b.limite), 0);
  const depenseBudgetee = lignes.filter((l) => l.budget).reduce((s, l) => s + l.depense, 0);
  const totalPasse = Object.values(moisPasse).reduce((s, v) => s + v, 0);
  const now = new Date();
  const finMois = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const joursRestants = finMois - now.getDate() + 1;
  const reste = totalBudget - depenseBudgetee;
  const depasses = lignes.filter((l) => l.budget && l.depense > Number(l.budget.limite));

  // Donut (conic-gradient)
  let acc = 0;
  const parts = lignes.filter((l) => l.depense > 0).map((l, i) => {
    const debut = acc; acc += (l.depense / (totalDepense || 1)) * 100;
    return { ...l, couleur: COULEURS[i % COULEURS.length], debut, fin: acc };
  });
  const gradient = parts.length ? `conic-gradient(${parts.map((p) => `${p.couleur} ${p.debut}% ${p.fin}%`).join(", ")})` : "var(--surface-2)";

  const save = async (e) => {
    e.preventDefault();
    const limite = parseMoney(edit.limite);
    const categorie = (edit.categorie || "").trim();
    if (categorie.length < 2) return toast("Choisissez une catégorie", "err");
    if (limite <= 0) return toast("Indiquez un plafond supérieur à 0 $", "err");
    const { error } = edit.id
      ? await sb.from("budgets").update({ limite }).eq("id", edit.id)
      : await sb.from("budgets").insert({ categorie, limite });
    if (error) return toast(/duplicate|unique/i.test(error.message) ? "Cette catégorie a déjà un budget" : error.message, "err");
    toast(edit.id ? `Budget ${categorie} : ${fmt(limite)} par mois` : `Budget ajouté pour ${categorie}`);
    setEdit(null); router.refresh();
  };
  const supprimer = async (b) => {
    if (!confirm(`Supprimer le budget ${b.categorie} ?`)) return;
    const { error } = await sb.from("budgets").delete().eq("id", b.id);
    if (error) return toast(error.message, "err");
    toast("Budget supprimé"); setEdit(null); router.refresh();
  };

  const libres = CATEGORIES.filter((c) => !budgets.some((b) => b.categorie === c));

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="hero">
        <div className="total-card">
          <span className="small" style={{ opacity: .8 }}>Reste à dépenser ce mois-ci</span>
          <span className="big" style={{ fontSize: 34 }}>{fmt(Math.max(0, reste))}</span>
          <span className="small" style={{ opacity: .85 }}>{fmt(depenseBudgetee)} dépensés sur {fmt(totalBudget)} budgétés · {joursRestants} jour{joursRestants > 1 ? "s" : ""} restant{joursRestants > 1 ? "s" : ""}</span>
          <div className="stats">
            <div><span className="xs" style={{ opacity: .8 }}>Toutes dépenses</span><div className="strong mono">{fmt(totalDepense)}</div></div>
            <div><span className="xs" style={{ opacity: .8 }}>Mois dernier</span><div className="strong mono">{fmt(totalPasse)}</div></div>
          </div>
        </div>
        <section className="card row" style={{ gap: 18, alignItems: "center" }}>
          <div className="donut" style={{ background: gradient }} role="img" aria-label="Répartition des dépenses du mois">
            <div><span className="xs muted">Dépenses</span><strong className="mono">{fmt(totalDepense)}</strong></div>
          </div>
          <div className="stack" style={{ gap: 6, flex: 1 }}>
            {parts.slice(0, 6).map((p) => (
              <div key={p.categorie} className="row small" style={{ gap: 8 }}>
                <i style={{ width: 9, height: 9, borderRadius: 3, background: p.couleur, flexShrink: 0 }} />
                <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.categorie}</span>
                <span className="muted mono">{Math.round(p.fin - p.debut)} %</span>
              </div>
            ))}
            {!parts.length && <span className="small muted">Aucune dépense ce mois-ci.</span>}
          </div>
        </section>
      </div>

      {depasses.length > 0 && (
        <div className="alert warn"><Icon name="alerte" size={18} />
          <span>Budget dépassé : {depasses.map((l) => `${l.categorie} (+${fmt(l.depense - l.budget.limite)})`).join(", ")}.</span>
        </div>
      )}

      <section className="card">
        <div className="card-head">
          <h2 className="h3">Par catégorie</h2>
          <button className="btn sm" onClick={() => setEdit({ categorie: libres[0] || "", limite: "" })}><Icon name="plus" size={16} />Nouveau budget</button>
        </div>
        {!lignes.length ? <Empty icon="tarte" title="Aucune dépense ni budget">Ajoutez un plafond mensuel pour suivre vos dépenses.</Empty> : (
          <div className="list">
            {lignes.map((l) => {
              const lim = l.budget ? Number(l.budget.limite) : 0;
              const pct = lim ? (l.depense / lim) * 100 : 0;
              const diff = l.depense - l.passe;
              return (
                <div key={l.categorie} className="budget-row">
                  <button className="list-item" onClick={() => setOuvert(ouvert === l.categorie ? null : l.categorie)} aria-expanded={ouvert === l.categorie}>
                    <span className="pastille"><Icon name={iconCategorie(l.categorie)} size={18} /></span>
                    <span className="info" style={{ gap: 6 }}>
                      <span className="row between" style={{ gap: 8 }}>
                        <strong>{l.categorie}</strong>
                        <span className="small"><span className="amount">{fmt(l.depense)}</span>{lim ? <span className="muted"> / {fmt(lim)}</span> : <span className="muted"> · sans budget</span>}</span>
                      </span>
                      {lim > 0 && <Gauge pct={pct} warn={pct > 85} />}
                      <span className="xs muted">
                        {lim ? (l.depense > lim ? <span className="danger">Dépassé de {fmt(l.depense - lim)}</span> : `Reste ${fmt(lim - l.depense)}`) : "Touchez pour voir le détail"}
                        {l.passe > 0 && ` · ${diff >= 0 ? "+" : "−"}${fmt(Math.abs(diff))} vs mois dernier`}
                      </span>
                    </span>
                  </button>
                  {ouvert === l.categorie && (
                    <div className="budget-detail">
                      {(recentes[l.categorie] || []).slice(0, 6).map((t) => (
                        <Link key={t.id} href={`/transactions?id=${t.id}`} className="row between small" style={{ padding: "6px 0" }}>
                          <span>{t.description} <span className="muted">· {fmtDate(t.created_at, { day: "numeric", month: "short" })}</span></span>
                          <span className="amount">{fmt(Math.abs(t.montant))}</span>
                        </Link>
                      ))}
                      {!(recentes[l.categorie] || []).length && <p className="small muted">Aucune dépense ce mois-ci.</p>}
                      <div className="row" style={{ gap: 8, marginTop: 8 }}>
                        {l.budget
                          ? <button className="btn ghost xs" onClick={() => setEdit({ ...l.budget, limite: String(l.budget.limite).replace(".", ",") })}><Icon name="modifier" size={14} />Modifier le plafond</button>
                          : <button className="btn xs" onClick={() => setEdit({ categorie: l.categorie, limite: String(Math.ceil(l.depense / 10) * 10 || 100) })}><Icon name="plus" size={14} />Fixer un budget</button>}
                        <Link className="btn ghost xs" href={`/transactions?q=${encodeURIComponent(l.categorie)}`}>Toutes les transactions</Link>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? `Budget ${edit.categorie}` : "Nouveau budget mensuel"}>
        {edit && (
          <form className="form" onSubmit={save}>
            {!edit.id && (
              <div className="field"><label htmlFor="bc">Catégorie</label>
                <div className="input"><select id="bc" value={edit.categorie} onChange={(e) => setEdit({ ...edit, categorie: e.target.value })}>
                  {[...new Set([edit.categorie, ...libres].filter(Boolean))].map((c) => <option key={c}>{c}</option>)}
                </select></div></div>
            )}
            <div className="field"><label htmlFor="bl">Plafond par mois</label><MoneyInput id="bl" value={edit.limite} onChange={(v) => setEdit({ ...edit, limite: v })} autoFocus />
              <span className="hint">Vous recevrez une alerte à 80 % puis au dépassement.</span></div>
            <button className="btn block">Enregistrer</button>
            {edit.id && <button type="button" className="btn ghost block danger" onClick={() => supprimer(edit)}><Icon name="poubelle" size={16} />Supprimer ce budget</button>}
          </form>
        )}
      </Modal>
    </div>
  );
}
