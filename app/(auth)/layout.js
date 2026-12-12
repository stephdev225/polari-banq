import { Star } from "@/components/Icon";

export default function AuthLayout({ children }) {
  return (
    <div className="auth">
      <aside className="auth-side" aria-hidden="true">
        <div className="logo" style={{ color: "#fff" }}><span className="logo-mark" style={{ background: "#fff", color: "#047857" }}><Star size={19} /></span>Polari Banq</div>
        <div style={{ position: "relative", zIndex: 1, display: "grid", gap: 14, maxWidth: 440 }}>
          <h2 style={{ fontSize: 36, fontWeight: 800, letterSpacing: -1, lineHeight: 1.1 }}>La banque qui suit votre rythme.</h2>
          <p style={{ opacity: .85 }}>Comptes sans frais, virements Interac instantanés, paiement de factures et contrôle total de vos cartes — depuis votre téléphone ou votre ordinateur.</p>
          <ul style={{ listStyle: "none", display: "grid", gap: 8, opacity: .9, fontSize: 14 }}>
            <li>✓ Connexion par Face ID ou empreinte digitale</li>
            <li>✓ Données hébergées au Canada</li>
            <li>✓ Déconnexion automatique après inactivité</li>
          </ul>
        </div>
        <p style={{ fontSize: 12, opacity: .7, position: "relative", zIndex: 1 }}>Projet de démonstration — fonds fictifs. © 2026 Polari Banq</p>
      </aside>
      <main className="auth-main">{children}</main>
    </div>
  );
}
