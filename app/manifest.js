export default function manifest() {
  return {
    name: "Polari Banq",
    short_name: "Polari",
    description: "Comptes, virements Interac, budget et objectifs d’épargne.",
    lang: "fr-CA",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f4f6f5",
    theme_color: "#059669",
    categories: ["finance"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Virement Interac", url: "/interac", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Déposer un chèque", url: "/depot", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Budget", url: "/budget", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
