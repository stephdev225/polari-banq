"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import Icon, { Star } from "./Icon";
import { supabaseBrowser } from "@/lib/supabase/client";
import { initiales, nomComplet } from "@/lib/format";

export function Logo({ href = "/" }) {
  return (
    <Link href={href} className="logo" aria-label="Polari Banq — accueil">
      <span className="logo-mark"><Star size={19} /></span>Polari Banq
    </Link>
  );
}

export function useTheme() {
  const [theme, setTheme] = useState("light");
  useEffect(() => { setTheme(document.documentElement.dataset.theme === "dark" ? "dark" : "light"); }, []);
  const apply = (t) => {
    setTheme(t);
    document.documentElement.dataset.theme = t;
    try { localStorage.setItem("polari-theme", t); } catch {}
  };
  return [theme, apply];
}

const NAV = [
  { href: "/", label: "Accueil", icon: "home" },
  { href: "/comptes", label: "Comptes", icon: "payer" },
  { href: "/virements", label: "Virements", icon: "envoyer" },
  { href: "/interac", label: "Virement Interac", icon: "courriel" },
  { href: "/factures", label: "Factures", icon: "note" },
  { href: "/depot", label: "Dépôt de chèque", icon: "camera" },
  { href: "/cartes", label: "Cartes", icon: "carte" },
  { href: "/releves", label: "Relevés", icon: "doc" },
];
const NAV_PLAN = [
  { href: "/budget", label: "Budget", icon: "tarte" },
  { href: "/objectifs", label: "Objectifs d’épargne", icon: "cible" },
];
const NAV2 = [
  { href: "/notifications", label: "Notifications", icon: "cloche" },
  { href: "/profil", label: "Mon profil", icon: "profil" },
  { href: "/securite", label: "Sécurité", icon: "bouclier" },
  { href: "/parametres", label: "Paramètres", icon: "aide" },
];
const TABS = [
  { href: "/", label: "Accueil", icon: "home" },
  { href: "/comptes", label: "Comptes", icon: "payer" },
  { href: "/virements", label: "Virer", icon: "envoyer" },
  { href: "/factures", label: "Payer", icon: "note" },
  { href: "/plus", label: "Plus", icon: "menu" },
];
const active = (path, href) => (href === "/" ? path === "/" : path === href || path.startsWith(href + "/"));

const IDLE_MS = 10 * 60 * 1000, WARN_MS = 60 * 1000;

export default function Shell({ profile, unread = 0, demo = false, staff = false, children }) {
  const path = usePathname() || "/";
  const router = useRouter();
  const [theme, setTheme] = useTheme();
  const [menu, setMenu] = useState(false);
  const [idleWarn, setIdleWarn] = useState(false);
  const [left, setLeft] = useState(60);
  const timers = useRef({});
  const menuRef = useRef(null);

  const logout = useCallback(async (reason) => {
    await supabaseBrowser().auth.signOut();
    router.replace(reason ? `/connexion?raison=${reason}` : "/connexion");
    router.refresh();
  }, [router]);

  // Déconnexion automatique après 10 min d'inactivité (avertissement 1 min avant)
  const reset = useCallback(() => {
    clearTimeout(timers.current.warn); clearTimeout(timers.current.out); clearInterval(timers.current.tick);
    setIdleWarn(false);
    timers.current.warn = setTimeout(() => {
      setIdleWarn(true); setLeft(60);
      timers.current.tick = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    }, IDLE_MS - WARN_MS);
    timers.current.out = setTimeout(() => logout("inactivite"), IDLE_MS);
  }, [logout]);

  useEffect(() => {
    const evs = ["mousedown", "keydown", "touchstart", "scroll"];
    const onAct = () => { if (!idleWarnRef.current) reset(); };
    evs.forEach((e) => window.addEventListener(e, onAct, { passive: true }));
    reset();
    return () => { evs.forEach((e) => window.removeEventListener(e, onAct)); Object.values(timers.current).forEach((t) => { clearTimeout(t); clearInterval(t); }); };
  }, [reset]);
  const idleWarnRef = useRef(false);
  useEffect(() => { idleWarnRef.current = idleWarn; }, [idleWarn]);

  useEffect(() => {
    const close = (e) => { if (menuRef.current && !menuRef.current.contains(e.target)) setMenu(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);
  useEffect(() => setMenu(false), [path]);

  return (
    <>
      <aside className="sidebar" aria-label="Navigation principale">
        <Logo />
        <p className="side-label">BANCAIRE</p>
        <nav style={{ display: "grid", gap: 2 }}>
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className={`side-link ${active(path, n.href) ? "active" : ""}`}>
              <Icon name={n.icon} size={19} />{n.label}
            </Link>
          ))}
        </nav>
        <p className="side-label">PLANIFIER</p>
        <nav style={{ display: "grid", gap: 2 }}>
          {NAV_PLAN.map((n) => (
            <Link key={n.href} href={n.href} className={`side-link ${active(path, n.href) ? "active" : ""}`}>
              <Icon name={n.icon} size={19} />{n.label}
            </Link>
          ))}
        </nav>
        <p className="side-label">MON ESPACE</p>
        <nav style={{ display: "grid", gap: 2 }}>
          {NAV2.map((n) => (
            <Link key={n.href} href={n.href} className={`side-link ${active(path, n.href) ? "active" : ""}`}>
              <Icon name={n.icon} size={19} />{n.label}
              {n.href === "/notifications" && unread > 0 && <span className="count">{unread > 9 ? "9+" : unread}</span>}
            </Link>
          ))}
        </nav>
        <div className="side-foot">
          {staff && <Link href="/admin" className="side-link"><Icon name="equipe" size={19} />Espace employé</Link>}
          <button className="side-link" onClick={() => logout()}><Icon name="sortie" size={19} />Se déconnecter</button>
        </div>
      </aside>

      <header className="topbar">
        <span className="logo-mobile"><Logo /></span>
        <div className="grow" />
        <form className="search" action="/transactions" role="search">
          <Icon name="recherche" size={17} />
          <input name="q" type="search" placeholder="Rechercher une transaction…" aria-label="Rechercher une transaction" />
        </form>
        <button className="icon-btn" onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          aria-label={theme === "dark" ? "Passer au mode clair" : "Passer au mode sombre"}>
          <Icon name={theme === "dark" ? "soleil" : "lune"} size={19} />
        </button>
        <Link href="/notifications" className="icon-btn" aria-label={`Notifications${unread ? ` : ${unread} non lues` : ""}`}>
          <Icon name="cloche" size={19} />{unread > 0 && <span className="dot" />}
        </Link>
        <div className="menu-wrap" ref={menuRef}>
          <button className="avatar" style={{ width: 42, height: 42 }} onClick={() => setMenu(!menu)} aria-haspopup="menu" aria-expanded={menu} aria-label="Menu du profil">
            {initiales(profile)}
          </button>
          {menu && (
            <div className="menu" role="menu">
              <div className="menu-head">
                <strong>{nomComplet(profile)}</strong>
                <div className="xs muted" style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{demo ? "Compte de démonstration" : profile?.courriel}</div>
              </div>
              <Link href="/profil" role="menuitem"><Icon name="profil" size={17} />Mon profil</Link>
              <Link href="/securite" role="menuitem"><Icon name="empreinte" size={17} />Sécurité et Face ID</Link>
              <Link href="/parametres" role="menuitem"><Icon name="aide" size={17} />Paramètres</Link>
              <button role="menuitem" className="danger" onClick={() => logout()}><Icon name="sortie" size={17} />Se déconnecter</button>
            </div>
          )}
        </div>
      </header>

      <main className="main"><div className="inner">
        {demo && (
          <div className="demo-bar no-print">
            <Icon name="eclair" size={17} />
            <span>Mode démo : explorez librement, tout fonctionne. Ce compte s’efface après 24 h.</span>
            <button className="link" onClick={async () => { await supabaseBrowser().auth.signOut(); router.replace("/inscription"); router.refresh(); }}>Ouvrir un vrai compte</button>
          </div>
        )}
        {children}</div>
        <p className="foot-note">Polari Banq · projet de démonstration de portfolio — les fonds affichés sont fictifs.</p>
      </main>

      <nav className="tabbar" aria-label="Navigation mobile">
        {TABS.map((t) => (
          <Link key={t.href} href={t.href} className={`tab ${active(path, t.href) ? "active" : ""}`}>
            <Icon name={t.icon} size={22} />{t.label}
          </Link>
        ))}
      </nav>

      {idleWarn && (
        <div className="idle" role="alertdialog" aria-label="Session sur le point d'expirer">
          <div className="modal" style={{ borderRadius: 20, maxWidth: 400, textAlign: "center", display: "grid", gap: 12 }}>
            <span className="pastille brand" style={{ margin: "0 auto", width: 52, height: 52 }}><Icon name="horloge" size={24} /></span>
            <h2 className="h2">Toujours là ?</h2>
            <p className="muted">Pour votre sécurité, vous serez déconnecté dans <strong style={{ color: "var(--text)" }}>{left} s</strong>.</p>
            <button className="btn block" onClick={reset}>Rester connecté</button>
            <button className="btn ghost block" onClick={() => logout()}>Me déconnecter</button>
          </div>
        </div>
      )}
    </>
  );
}
