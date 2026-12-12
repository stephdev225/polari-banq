import "./globals.css";
import { ToastProvider } from "@/components/ui";
import SwRegister from "@/components/SwRegister";

export const metadata = {
  title: { default: "Polari Banq", template: "%s — Polari Banq" },
  description: "Polari Banq : comptes, virements Interac, paiement de factures et cartes, en toute sécurité.",
  icons: { icon: "/icon.svg", apple: "/icons/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "Polari", statusBarStyle: "default" },
};
export const viewport = {
  width: "device-width", initialScale: 1, viewportFit: "cover",
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#ffffff" }, { media: "(prefers-color-scheme: dark)", color: "#111916" }],
};
const themeScript = `(function(){try{var t=localStorage.getItem('polari-theme');if(!t){t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}document.documentElement.dataset.theme=t}catch(e){document.documentElement.dataset.theme='light'}})();`;

export default function RootLayout({ children }) {
  return (
    <html lang="fr-CA" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
      </head>
      <body><ToastProvider>{children}</ToastProvider><SwRegister /></body>
    </html>
  );
}
