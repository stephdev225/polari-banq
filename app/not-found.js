import Link from "next/link";
export default function NotFound() {
  return (
    <div style={{ minHeight: "70vh", display: "grid", placeItems: "center", padding: 20 }}>
      <div className="card" style={{ maxWidth: 460, textAlign: "center", display: "grid", gap: 10 }}>
        <h1 className="h1">Page introuvable</h1>
        <p className="muted">Cette page n’existe pas ou a été déplacée.</p>
        <Link href="/" className="btn">Retour à l’accueil</Link>
      </div>
    </div>
  );
}
