"use client";
import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import Icon, { Star } from "@/components/Icon";
import { supabaseBrowser } from "@/lib/supabase/client";

function Demo() {
  const router = useRouter();
  const sp = useSearchParams();
  const suite = (sp.get("suite") || "/").startsWith("/") ? sp.get("suite") || "/" : "/";
  const [err, setErr] = useState("");
  const lance = useRef(false);

  useEffect(() => {
    if (lance.current) return; lance.current = true;
    (async () => {
      const sb = supabaseBrowser();
      const { data: { user } } = await sb.auth.getUser();
      if (!user) {
        const { error } = await sb.auth.signInAnonymously({ options: { data: { prenom: "Alex", nom: "Tremblay" } } });
        if (error) {
          setErr(/disabled|not enabled/i.test(error.message) ? "La démo est momentanément indisponible." : /rate|limit/i.test(error.message) ? "Trop de démos lancées depuis ce réseau. Réessayez dans quelques minutes." : "Impossible de préparer la démo. Réessayez.");
          return;
        }
      }
      router.replace(suite); router.refresh();
    })();
  }, [router, suite]);

  return (
    <main className="auth-main" style={{ minHeight: "100vh" }}>
      <div className="auth-card" style={{ textAlign: "center", justifyItems: "center" }}>
        <span className="logo-mark" style={{ width: 56, height: 56, borderRadius: 16 }}><Star size={28} /></span>
        {err ? (
          <>
            <h1 className="h2">{err}</h1>
            <p className="muted">Vous pouvez aussi ouvrir un compte gratuit : les fonds sont fictifs.</p>
            <div className="row" style={{ gap: 8 }}>
              <Link href="/inscription" className="btn">Ouvrir un compte</Link>
              <Link href="/bienvenue" className="btn ghost"><Icon name="retour" size={16} />Retour</Link>
            </div>
          </>
        ) : (
          <>
            <h1 className="h2">Préparation de votre compte démo…</h1>
            <p className="muted">Comptes, cartes, historique et objectifs sont créés pour vous. Aucune inscription, aucune donnée personnelle.</p>
            <div className="skeleton" style={{ width: 220, height: 8 }} />
          </>
        )}
      </div>
    </main>
  );
}

export default function Page() { return <Suspense><Demo /></Suspense>; }
