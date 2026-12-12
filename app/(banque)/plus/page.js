import Link from "next/link";
import Icon from "@/components/Icon";
import { PageHead } from "@/components/bank";
import LogoutButton from "./LogoutButton";

export const metadata = { title: "Plus" };

const LIENS = [
  ["Bancaire", [["/interac", "courriel", "Virement Interac"], ["/interac?onglet=demandes", "demande", "Demander de l’argent"], ["/depot", "camera", "Dépôt de chèque"], ["/cartes", "carte", "Mes cartes"], ["/releves", "doc", "Relevés de compte"], ["/transactions", "recherche", "Rechercher une transaction"], ["/comptes/ouvrir", "plus", "Ouvrir un compte"]]],
  ["Planifier", [["/budget", "tarte", "Budget du mois"], ["/objectifs", "cible", "Objectifs d’épargne"]]],
  ["Mon espace", [["/notifications", "cloche", "Notifications"], ["/profil", "profil", "Mon profil"], ["/securite", "empreinte", "Sécurité et Face ID"], ["/parametres", "aide", "Paramètres"]]],
];

export default function Plus() {
  return (
    <>
      <PageHead title="Plus" />
      <div className="stack">
        {LIENS.map(([titre, l]) => (
          <section key={titre} className="card">
            <h2 className="h3" style={{ marginBottom: 4 }}>{titre}</h2>
            <div className="list">{l.map(([h, i, t]) => (
              <Link key={h} href={h} className="list-item"><span className="pastille sm brand"><Icon name={i} size={16} /></span><span className="info"><strong>{t}</strong></span><Icon name="chevron" size={16} className="muted" /></Link>
            ))}</div>
          </section>
        ))}
        <LogoutButton />
      </div>
    </>
  );
}
