import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";

const PUBLIC = ["/connexion", "/inscription", "/mot-de-passe-oublie", "/reinitialiser", "/auth", "/demo", "/bienvenue"];

export async function middleware(request) {
  let response = NextResponse.next({ request });
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (list) => {
          list.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    }
  );
  const { data: { user } } = await supabase.auth.getUser();
  const path = request.nextUrl.pathname;
  const isPublic = PUBLIC.some((p) => path === p || path.startsWith(p + "/"));
  const redirect = (pathname, search = "") => {
    const url = request.nextUrl.clone();
    url.pathname = pathname; url.search = search;
    const r = NextResponse.redirect(url);
    response.cookies.getAll().forEach((c) => r.cookies.set(c));
    return r;
  };

  if (!user) {
    // Visiteur : la page d'accueil publique remplace le tableau de bord
    if (path === "/") {
      const url = request.nextUrl.clone(); url.pathname = "/bienvenue";
      return NextResponse.rewrite(url);
    }
    if (!isPublic && path !== "/verification") return redirect("/connexion", `?suite=${encodeURIComponent(path)}`);
    if (path === "/verification") return redirect("/connexion");
    return response;
  }

  // Double authentification : exiger le code si l'utilisateur l'a activée
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  const doitVerifier = aal?.nextLevel === "aal2" && aal?.currentLevel !== "aal2";
  if (doitVerifier && path !== "/verification" && !path.startsWith("/auth")) {
    return redirect("/verification", path !== "/" ? `?suite=${encodeURIComponent(path)}` : "");
  }
  if (!doitVerifier && path === "/verification") return redirect("/");

  if (path === "/connexion" || path === "/inscription") return redirect("/");
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|manifest.webmanifest|sw.js|hors-ligne.html|icons/|.*\\.(?:png|jpg|svg|webp|ico)$).*)"],
};
