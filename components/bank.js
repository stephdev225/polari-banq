import Link from "next/link";
import Icon, { Star } from "./Icon";
import { fmt, fmtSigned, fmtDate, iconCategorie, iconCompte, disponible, typeCompte, statutTx } from "@/lib/format";

export function AccountRow({ a }) {
  const credit = a.type === "credit";
  return (
    <Link href={`/comptes/${a.id}`} className="acct">
      <span className="pastille brand"><Icon name={iconCompte[a.type]} size={19} /></span>
      <span className="info">
        <strong>{a.nom}</strong>
        <span className="xs muted mono">{typeCompte[a.type]} · {a.transit}-{a.numero}</span>
      </span>
      <span style={{ textAlign: "right" }}>
        <span className="amount" style={{ display: "block" }}>{credit ? fmt(Math.abs(a.solde)) : fmt(a.solde)}</span>
        <span className="xs muted">{credit ? `Solde dû · disp. ${fmt(disponible(a))}` : "Disponible"}</span>
      </span>
      <Icon name="chevron" size={17} className="muted" />
    </Link>
  );
}

export function TxRow({ t, compte }) {
  const inc = Number(t.montant) > 0;
  return (
    <Link href={`/transactions?id=${t.id}`} className="list-item">
      <span className="pastille"><Icon name={iconCategorie(t.categorie)} size={18} /></span>
      <span className="info">
        <strong>{t.description}</strong>
        <span className="xs muted">{t.categorie} · {fmtDate(t.created_at, { day: "numeric", month: "short" })}{compte ? ` · ${compte}` : ""}{statutTx[t.statut] ? ` · ${statutTx[t.statut]}` : ""}</span>
      </span>
      <span className={`amount ${inc ? "brand" : ""}`}>{fmtSigned(t.montant)}</span>
    </Link>
  );
}

export function BankCard({ c, nomTitulaire }) {
  return (
    <div className={`bank-card ${c.type} ${c.gelee ? "gelee" : ""}`}>
      <div className="bc-top"><span>{c.nom}</span><Star size={22} color="#fff" /></div>
      <div className="chip-ic" />
      {c.gelee && <span className="badge-gele"><Icon name="flocon" size={15} />Carte gelée</span>}
      <div className="num">••••&nbsp;&nbsp;••••&nbsp;&nbsp;••••&nbsp;&nbsp;{c.last4}</div>
      <div className="bc-bottom"><span>{nomTitulaire}</span><span>Exp. {c.expiration}</span></div>
    </div>
  );
}

export function Gauge({ pct, warn }) {
  const p = Math.max(0, Math.min(100, pct || 0));
  return <div className={`gauge ${warn || p > 85 ? "warn" : ""}`} role="progressbar" aria-valuenow={Math.round(p)} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${p}%` }} /></div>;
}

export function FluxChart({ data }) {
  const max = Math.max(1, ...data.map((d) => Math.max(d.entrees, d.sorties)));
  return (
    <div className="bars" role="img" aria-label="Entrées et sorties par mois">
      {data.map((d, i) => (
        <div key={d.cle} className="bar-group">
          <div className="bar-pair">
            <span className="bar" style={{ height: `${(d.entrees / max) * 100}%` }} title={`Entrées ${d.mois} : ${fmt(d.entrees)}`} />
            <span className="bar soft" style={{ height: `${(d.sorties / max) * 100}%` }} title={`Sorties ${d.mois} : ${fmt(d.sorties)}`} />
          </div>
          <span className={`xs ${i === data.length - 1 ? "brand" : "muted"}`}>{d.mois}</span>
        </div>
      ))}
    </div>
  );
}

/** Group transactions by month for the last n months (amounts from non-credit, excluding internal transfers) */
export function fluxParMois(txs, n = 6) {
  const now = new Date();
  const mois = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    mois.push({ cle: `${d.getFullYear()}-${d.getMonth()}`, mois: new Intl.DateTimeFormat("fr-CA", { month: "short" }).format(d).replace(".", ""), entrees: 0, sorties: 0 });
  }
  for (const t of txs) {
    if (["virement", "paiement", "interac_annule", "remboursement"].includes(t.type)) continue;
    const d = new Date(t.created_at);
    const m = mois.find((x) => x.cle === `${d.getFullYear()}-${d.getMonth()}`);
    if (!m) continue;
    if (Number(t.montant) > 0) m.entrees += Number(t.montant); else m.sorties += Math.abs(Number(t.montant));
  }
  return mois;
}

export function PageHead({ title, sub, children }) {
  return (
    <div className="page-head">
      <div><h1 className="h1">{title}</h1>{sub && <p className="muted">{sub}</p>}</div>
      {children && <div className="row wrap">{children}</div>}
    </div>
  );
}
