import { BackLink } from "@/components/ui";
import { PageHead } from "@/components/bank";
import { requireUser } from "@/lib/supabase/server";
import { DEPENSES, debutMois } from "@/lib/format";
import BudgetClient from "./BudgetClient";

export const metadata = { title: "Budget" };

export default async function Budget() {
  const { supabase } = await requireUser();
  const debut = debutMois();
  const d = new Date(debut); const precedent = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 1, 5)).toISOString();
  const [{ data: budgets }, { data: tx }] = await Promise.all([
    supabase.from("budgets").select("*").order("categorie"),
    supabase.from("transactions").select("id, montant, categorie, description, created_at, type")
      .lt("montant", 0).in("type", DEPENSES).gte("created_at", precedent).order("created_at", { ascending: false }),
  ]);
  const ceMois = {}, moisPasse = {}, recentes = {};
  for (const t of tx || []) {
    const cible = t.created_at >= debut ? ceMois : moisPasse;
    cible[t.categorie] = (cible[t.categorie] || 0) + Math.abs(Number(t.montant));
    if (t.created_at >= debut) (recentes[t.categorie] ||= []).push(t);
  }
  return (
    <>
      <BackLink />
      <PageHead title="Budget" sub="Vos dépenses du mois par catégorie, comparées à vos plafonds." />
      <BudgetClient budgets={budgets || []} ceMois={ceMois} moisPasse={moisPasse} recentes={recentes} />
    </>
  );
}
