import Link from "next/link";
import Icon, { Star } from "@/components/Icon";
import { requireUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata = { title: { default: "Espace employé", template: "%s — Espace employé Polari" }, robots: { index: false } };

export default async function AdminLayout({ children }) {
  const { supabase } = await requireUser();
  const { data: staff } = await supabase.rpc("is_staff");
  return (
    <div className="admin">
      <header className="site-nav">
        <div className="site-wrap row between">
          <Link href="/admin" className="logo"><span className="logo-mark" style={{ background: "var(--text)", color: "var(--page)" }}><Star size={19} /></span>Polari <span className="chip" style={{ marginLeft: 4 }}>Espace employé</span></Link>
          <Link href="/" className="btn ghost sm"><Icon name="home" size={16} />Mes comptes</Link>
        </div>
      </header>
      <main className="site-wrap" style={{ paddingTop: 20, paddingBottom: 40 }}>
        {staff ? children : (
          <section className="card stack" style={{ maxWidth: 520, margin: "40px auto", textAlign: "center", justifyItems: "center" }}>
            <span className="pastille brand" style={{ width: 52, height: 52 }}><Icon name="cadenas" size={24} /></span>
            <h1 className="h2">Accès réservé au personnel</h1>
            <p className="muted">Cet espace sert aux conseillers Polari pour gérer les comptes clients, les cartes et les contestations.</p>
            <Link href="/" className="btn"><Icon name="retour" size={16} />Retour à mes comptes</Link>
          </section>
        )}
      </main>
    </div>
  );
}
