export const fmt = (n) =>
  new Intl.NumberFormat("fr-CA", { style: "currency", currency: "CAD" }).format(Number(n) || 0);

export const fmtSigned = (n) => (Number(n) > 0 ? "+" : Number(n) < 0 ? "−" : "") + fmt(Math.abs(Number(n)));

export const fmtDate = (d, opts = { day: "numeric", month: "short", year: "numeric" }) =>
  new Intl.DateTimeFormat("fr-CA", { timeZone: "America/Toronto", ...opts }).format(new Date(d));

export const fmtDateTime = (d) =>
  new Intl.DateTimeFormat("fr-CA", { timeZone: "America/Toronto", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(d));

export const typeCompte = { cheques: "Compte chèques", epargne: "Épargne", celi: "CELI", credit: "Carte de crédit" };

export const iconCompte = { cheques: "payer", epargne: "bouclier", celi: "stats", credit: "carte" };

export const iconCategorie = (c = "") => {
  const k = c.toLowerCase();
  if (k.includes("épicerie")) return "panier";
  if (k.includes("revenu") || k.includes("dépôt")) return "salaire";
  if (k.includes("facture") || k.includes("électricité")) return "eclair";
  if (k.includes("logement")) return "home";
  if (k.includes("abonnement")) return "tele";
  if (k.includes("transport")) return "transport";
  if (k.includes("virement")) return "envoyer";
  if (k.includes("épargne")) return "cible";
  if (k.includes("rembours")) return "recevoir";
  if (k.includes("paiement")) return "check";
  if (k.includes("intérêt")) return "stats";
  if (k.includes("restaurant")) return "resto";
  if (k.includes("santé")) return "coeur";
  if (k.includes("retrait")) return "payer";
  if (k.includes("magasinage")) return "sac";
  return "note";
};

/** "available" for a credit account = limit + balance (balance is negative when owed) */
export const disponible = (a) => (a.type === "credit" ? Number(a.limite_credit) + Number(a.solde) : Number(a.solde));

export const nomComplet = (p) => [p?.prenom, p?.nom].filter(Boolean).join(" ") || "Client Polari";
export const initiales = (p) => ((p?.prenom?.[0] || "") + (p?.nom?.[0] || "")).toUpperCase() || "PB";

export const motDePasseValide = (m) =>
  m.length >= 10 && /[A-Z]/.test(m) && /[a-z]/.test(m) && /\d/.test(m);

export const statutTx = { complete: null, rembourse: "Remboursée", en_attente: "En attente", conteste: "Contestée" };

/** Début du mois courant (heure de Québec), en ISO */
export const debutMois = () => {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", year: "numeric", month: "2-digit" }).formatToParts(new Date());
  const y = p.find((x) => x.type === "year").value, m = p.find((x) => x.type === "month").value;
  return new Date(`${y}-${m}-01T05:00:00Z`).toISOString();
};

export const DEPENSES = ["achat", "facture", "retrait", "interac_envoye"];
