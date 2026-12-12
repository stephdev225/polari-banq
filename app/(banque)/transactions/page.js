import Link from "next/link";
import Icon from "@/components/Icon";
import { BackLink } from "@/components/ui";
import { PageHead, TxRow } from "@/components/bank";
import { requireUser } from "@/lib/supabase/server";
import { fmt, fmtSigned, iconCategorie, typeCompte } from "@/lib/format";

export const metadata = { title: "Transactions" };

export default async function Transactions({ searchParams }) {
  const sp = (await searchParams) || {};
  const { supabase } = await requireUser();
  const q = (sp.q || "").toString().trim().slice(0, 60);
  const safe = q.replace(/[%,()]/g, "");
  const cat = (sp.cat || "").toString();

  let req = supabase.from("transactions").select("*, accounts(nom, type, numero)").order("created_at", { ascending: false }).limit(200);
  if (safe) req = req.or(`description.ilike.%${safe}%,categorie.ilike.%${safe}%,contrepartie.ilike.%${safe}%,reference.ilike.%${safe}%`);
  if (cat) req = req.eq("categorie", cat);
  const [{ data: txs }, { data: detail }, { data: cats }] = await Promise.all([
    req,
    sp.id ? supabase.from("transactions").select("*, accounts(nom, type, numero, transit)").eq("id", sp.id).maybeSingle() : Promise.resolve({ data: null }),
    supabase.from("transactions").select("categorie").limit(1000),
  ]);
  const categories = [...new Set((cats || []).map((c) => c.categorie))].sort();
  const total = (txs || []).reduce((s, t) => s + Number(t.montant), 0);

  return (
    <>
      <BackLink />
      <PageHead title="Transactions" sub={q || cat ? `${txs?.length || 0} résultat(s) · net ${fmtSigned(total)}` : "Toutes vos opérations, tous comptes confondus."} />

      {detail && (
        <section className="card" style={{ marginBottom: 16, borderColor: "var(--brand)" }}>
          <div className="row" style={{ gap: 14, alignItems: "flex-start" }}>
            <span className="pastille brand" style={{ width: 48, height: 48 }}><Icon name={iconCategorie(detail.categorie)} size={22} /></span>
            <div style={{ flex: 1 }}>
              <h2 className="h2">{detail.description}</h2>
              <p className={`big ${detail.montant > 0 ? "brand" : ""}`} style={{ fontSize: 26 }}>{fmtSigned(detail.montant)}</p>
            </div>
            <Link href="/transactions" className="icon-btn" aria-label="Fermer le détail"><Icon name="x" size={18} /></Link>
          </div>
          <div className="recap" style={{ marginTop: 12 }}>
            <div><span>Date</span><span>{new Intl.DateTimeFormat("fr-CA", { dateStyle: "full", timeStyle: "short", timeZone: "America/Toronto" }).format(new Date(detail.created_at))}</span></div>
            <div><span>Compte</span><span>{detail.accounts?.nom} ({detail.accounts?.transit}-{detail.accounts?.numero})</span></div>
            <div><span>Catégorie</span><span>{detail.categorie}</span></div>
            {detail.contrepartie && <div><span>Contrepartie</span><span>{detail.contrepartie}</span></div>}
            <div><span>Solde après</span><span>{fmt(detail.accounts?.type === "credit" ? Math.abs(detail.solde_apres) : detail.solde_apres)}</span></div>
            <div><span>Référence</span><span className="mono">{detail.reference}</span></div>
            <div><span>Statut</span><span>{detail.statut === "complete" ? "Complétée" : detail.statut}</span></div>
          </div>
        </section>
      )}

      <section className="card">
        <form className="filters" style={{ marginBottom: 8 }}>
          <div className="input" style={{ flex: "1 1 240px" }}><Icon name="recherche" size={16} /><input name="q" defaultValue={q} placeholder="Marchand, catégorie, référence…" aria-label="Rechercher" /></div>
          <div className="input"><select name="cat" defaultValue={cat} aria-label="Catégorie"><option value="">Toutes les catégories</option>{categories.map((c) => <option key={c} value={c}>{c}</option>)}</select></div>
          <button className="btn sm">Rechercher</button>
          {(q || cat) && <Link href="/transactions" className="link">Effacer</Link>}
        </form>
        {!(txs || []).length ? <p className="muted small" style={{ padding: "18px 0" }}>Aucune transaction trouvée.</p> : (
          <div className="list">{txs.map((t) => <TxRow key={t.id} t={t} compte={`${t.accounts?.nom}`} />)}</div>
        )}
      </section>
    </>
  );
}
