import Link from "next/link";
import Icon, { Star } from "@/components/Icon";
import InstallButton from "@/components/InstallButton";

export const metadata = {
  title: "Polari Banq — la banque simple, dans votre poche",
  description: "Comptes sans frais, virements Interac, budget, objectifs d’épargne et dépôt de chèque mobile. Essayez la démo sans inscription.",
};

const FONCTIONS = [
  ["courriel", "Virements Interac", "Envoyez ou demandez de l’argent avec un simple courriel. Dépôt automatique instantané.", "/interac"],
  ["tarte", "Budget intelligent", "Vos dépenses classées par catégorie, avec une alerte à 80 % de chaque plafond.", "/budget"],
  ["cible", "Objectifs d’épargne", "Voyage, mise de fonds, fonds d’urgence : épargnez à la main ou chaque semaine, automatiquement.", "/objectifs"],
  ["camera", "Dépôt de chèque", "Photographiez le recto et le verso : l’argent est dans votre compte en quelques minutes.", "/depot"],
  ["carte", "Contrôle des cartes", "Gelez une carte perdue en un geste, changez votre NIP, réglez vos limites.", "/cartes"],
  ["note", "Paiement de factures", "Hydro-Québec, Vidéotron, Revenu Québec… paiement immédiat, différé ou mensuel.", "/factures"],
];

const SECURITE = [
  ["empreinte", "Face ID et empreinte", "Connexion biométrique par clé d’accès, sans mot de passe."],
  ["code", "Double authentification", "Code à 6 chiffres via Google Authenticator ou Authy."],
  ["horloge", "Déconnexion automatique", "Session fermée après 10 minutes d’inactivité."],
  ["globe", "Données au Canada", "Hébergement à Montréal, chiffrement en transit et au repos."],
];

export default function Bienvenue() {
  return (
    <div className="site">
      <header className="site-nav">
        <div className="site-wrap row between">
          <Link href="/bienvenue" className="logo" aria-label="Polari Banq"><span className="logo-mark"><Star size={19} /></span>Polari Banq</Link>
          <nav className="row" style={{ gap: 8 }}>
            <Link href="/connexion" className="btn ghost sm">Se connecter</Link>
            <Link href="/inscription" className="btn sm hide-xs">Ouvrir un compte</Link>
          </nav>
        </div>
      </header>

      <main>
        <section className="site-wrap site-hero">
          <div className="stack" style={{ gap: 18, alignContent: "center" }}>
            <span className="chip warn" style={{ justifySelf: "start" }}>Projet de démonstration · fonds fictifs</span>
            <h1 className="site-h1">Votre banque, enfin simple.</h1>
            <p className="site-lead">Comptes sans frais, virements Interac, budget, objectifs d’épargne et dépôt de chèque mobile. Sur le web et en application.</p>
            <div className="row wrap" style={{ gap: 10 }}>
              <Link href="/demo" className="btn"><Icon name="eclair" size={18} />Essayer la démo</Link>
              <Link href="/inscription" className="btn ghost">Ouvrir un compte</Link>
            </div>
            <p className="xs muted">Démo sans inscription : un compte complet est créé pour vous, puis effacé après 24 h.</p>
          </div>
          <div className="phone" aria-hidden="true">
            <div className="phone-screen">
              <div className="row between xs" style={{ fontWeight: 700 }}><span>9:41</span><span>●●●</span></div>
              <div className="row between" style={{ marginTop: 14 }}>
                <span><span className="xs muted">Bonjour,</span><br /><strong>Alex Tremblay</strong></span>
                <span className="avatar" style={{ width: 36, height: 36, fontSize: 12 }}>AT</span>
              </div>
              <div className="total-card" style={{ marginTop: 14, padding: 16 }}>
                <span className="xs" style={{ opacity: .8 }}>Avoir total</span>
                <span style={{ fontSize: 26, fontWeight: 800, letterSpacing: -.8 }}>6 635,32 $</span>
                <div className="stats" style={{ marginTop: 10 }}><div><span className="xs" style={{ opacity: .8 }}>Entrées</span><div className="strong small">3 700 $</div></div><div><span className="xs" style={{ opacity: .8 }}>Sorties</span><div className="strong small">1 618 $</div></div></div>
              </div>
              <div className="quick" style={{ marginTop: 12, gap: 6 }}>
                {[["envoyer", "Virer"], ["courriel", "Interac"], ["note", "Payer"], ["camera", "Déposer"]].map(([i, l]) => (
                  <span key={l} className="q"><span className="ic"><Icon name={i} size={16} /></span>{l}</span>
                ))}
              </div>
              <div className="card" style={{ marginTop: 12, padding: 12 }}>
                <div className="row between small"><strong>Voyage</strong><span className="muted">1 350 / 2 500 $</span></div>
                <div className="gauge" style={{ marginTop: 8 }}><span style={{ width: "54%" }} /></div>
              </div>
              <div className="card" style={{ marginTop: 10, padding: "4px 12px" }}>
                {[["panier", "Super C", "−72,10 $"], ["salaire", "Paie — dépôt direct", "+1 850,00 $"], ["resto", "Café Krieghoff", "−38,20 $"]].map(([i, d, m]) => (
                  <div key={d} className="list-item" style={{ padding: "8px 0" }}><span className="pastille sm"><Icon name={i} size={15} /></span><span className="info"><strong className="small">{d}</strong></span><span className={`amount small ${m.startsWith("+") ? "brand" : ""}`}>{m}</span></div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="site-wrap site-section">
          <div className="site-head"><h2 className="site-h2">Tout ce qu’on attend d’une banque.</h2><p className="muted">Chaque fonction est réelle : touchez une carte pour l’essayer dans la démo.</p></div>
          <div className="feature-grid">
            {FONCTIONS.map(([i, t, d, h]) => (
              <Link key={t} href={`/demo?suite=${h}`} className="card feature">
                <span className="pastille brand"><Icon name={i} size={20} /></span>
                <h3 className="h3">{t}</h3>
                <p className="small muted">{d}</p>
                <span className="link row" style={{ gap: 4 }}>Essayer <Icon name="chevron" size={14} /></span>
              </Link>
            ))}
          </div>
        </section>

        <section className="site-wrap site-section">
          <div className="site-band">
            <div className="site-head" style={{ marginBottom: 0 }}><h2 className="site-h2" style={{ color: "#fff" }}>La sécurité d’une grande banque.</h2><p style={{ opacity: .85 }}>Les protections qu’on attend d’une banque moderne.</p></div>
            <div className="band-grid">
              {SECURITE.map(([i, t, d]) => (
                <div key={t} className="stack" style={{ gap: 6 }}>
                  <span className="band-ic"><Icon name={i} size={20} /></span>
                  <strong>{t}</strong><span className="small" style={{ opacity: .85 }}>{d}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="site-wrap site-section">
          <div className="card site-install">
            <div className="stack" style={{ gap: 8 }}>
              <h2 className="site-h2">Installez Polari sur votre téléphone.</h2>
              <p className="muted">Plein écran, icône sur l’écran d’accueil et Face ID, sans passer par l’App Store.</p>
              <ul className="small muted install-steps">
                <li><strong>iPhone :</strong> ouvrez ce site dans Safari, touchez Partager, puis « Sur l’écran d’accueil ».</li>
                <li><strong>Android :</strong> touchez « Installer l’application » dans Chrome, ou le bouton ci-contre.</li>
              </ul>
            </div>
            <InstallButton />
          </div>
        </section>
      </main>

      <footer className="site-wrap site-foot">
        <div className="row between wrap" style={{ gap: 12 }}>
          <span className="logo" style={{ fontSize: 15 }}><span className="logo-mark" style={{ width: 28, height: 28, borderRadius: 8 }}><Star size={15} /></span>Polari Banq</span>
          <nav className="row wrap small" style={{ gap: 16 }}>
            <Link href="/connexion">Connexion</Link><Link href="/inscription">Ouvrir un compte</Link><Link href="/demo">Démo</Link>
          </nav>
        </div>
        <p className="xs muted">Polari Banq est un projet de démonstration conçu et développé par Polari Digital. Ce n’est pas une institution financière : aucun argent réel n’est déposé, et les fonds affichés sont fictifs. © 2026</p>
      </footer>
    </div>
  );
}
