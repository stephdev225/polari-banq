"use client";
export default function Erreur({ reset }) {
  return (
    <div style={{ minHeight: "60vh", display: "grid", placeItems: "center", padding: 20 }}>
      <div className="card" style={{ maxWidth: 460, textAlign: "center", display: "grid", gap: 10 }}>
        <h1 className="h2">Un problème est survenu</h1>
        <p className="muted">Réessayez dans un instant. Si le problème persiste, reconnectez-vous.</p>
        <button className="btn" onClick={() => reset()}>Réessayer</button>
      </div>
    </div>
  );
}
