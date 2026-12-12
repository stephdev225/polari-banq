import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

// Lien reçu par courriel (confirmation, réinitialisation, changement de courriel)
export async function GET(request) {
  const url = new URL(request.url);
  const token_hash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type");
  const code = url.searchParams.get("code");
  const next = url.searchParams.get("next") || (type === "recovery" ? "/reinitialiser" : "/");
  const supabase = await supabaseServer();
  let error;
  if (code) ({ error } = await supabase.auth.exchangeCodeForSession(code));
  else if (token_hash && type) ({ error } = await supabase.auth.verifyOtp({ type, token_hash }));
  else error = { message: "Lien invalide" };
  const dest = new URL(error ? "/connexion?raison=lien" : next, url.origin);
  return NextResponse.redirect(dest);
}
