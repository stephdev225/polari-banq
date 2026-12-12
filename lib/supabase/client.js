"use client";
import { createBrowserClient } from "@supabase/ssr";

let client;
export function supabaseBrowser() {
  if (!client) {
    client = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
      { auth: { experimental: { passkey: true } } }
    );
  }
  return client;
}
